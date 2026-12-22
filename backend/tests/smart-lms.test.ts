import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import {
  getRoleEmailError,
  isValidRoleEmail,
} from "../src/lib/emailValidation";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { signAuthToken, verifyAuthToken } from "../src/lib/jwt";
import { generateQrMatrix, generateQrSvg } from "../src/lib/qr";
import { generateCertificatePdf } from "../src/lib/pdf";
import {
  chunkModuleText,
  extractKeywords,
  extractTextFromDocxBuffer,
  extractTextFromUploadedFile,
  matchWebsiteFaq,
  trySolveMathQuery,
} from "../src/lib/rag";
import { computeLocalEmbedding, cosineSimilarity } from "../src/lib/embeddings";
import {
  buildJitsiMeetingInfo,
  evaluateAttendanceStatus,
} from "../src/modules/attendance/attendance.routes";
import { ensureStudentCannotRename } from "../src/modules/users/users.routes";
import {
  checkChallengeExpectation,
  executeInIsolatedSandbox,
  validateSandboxCode,
} from "../src/lib/sandbox";
import { gradeQuizQuestions } from "../src/modules/quizzes/quizzes.routes";
import {
  requirePermission,
  requireRoles,
} from "../src/middleware/rbac.middleware";
import { COURSE_CATALOG } from "../prisma/curriculum-catalog";
import { COURSE_PROJECTS } from "../prisma/project-catalog";
import { buildRichLessonContent } from "../prisma/lesson-content-builder";
import { evaluateCertificateConditions } from "../src/modules/certificates/issueHelper";
import { validateProjectUpload } from "../src/modules/projects/projects.routes";
import {
  buildVerifiedVideoRecommendations,
  explainLessonWithAi,
  generatePracticeQuestions,
  gradePracticeQuestions,
} from "../src/lib/aiTutor";

test("Strict role email validation enforces exact domain per role", () => {
  assert.equal(isValidRoleEmail("abebegeta@student.dev", "STUDENT"), true);
  assert.equal(isValidRoleEmail("AbebeGeta@STUDENT.DEV", "STUDENT"), true);
  assert.equal(isValidRoleEmail("dawitbekele@trainer.dev", "STUDENT"), false);
  assert.equal(isValidRoleEmail("abebe@gmail.com", "STUDENT"), false);

  assert.equal(isValidRoleEmail("dawitbekele@trainer.dev", "TRAINER"), true);
  assert.equal(isValidRoleEmail("michaeltesfaye@admin.dev", "TRAINER"), false);

  assert.equal(isValidRoleEmail("michaeltesfaye@admin.dev", "ADMIN"), true);
  assert.equal(
    isValidRoleEmail("johnabraham@superadmin.dev", "SUPER_ADMIN"),
    true,
  );

  const errMsg = getRoleEmailError("hacker@gmail.com", "ADMIN");
  assert.ok(errMsg && errMsg.includes("@admin.dev"));
});

test("Student profile registered name modification is rejected on backend while permitted for Trainers/Admins", () => {
  assert.throws(
    () => ensureStudentCannotRename("STUDENT", "Attempted New Name"),
    (err: Error & { statusCode?: number; code?: string }) =>
      err.statusCode === 403 && err.code === "STUDENT_NAME_LOCKED",
  );
  // Omitting fullName for STUDENT succeeds
  assert.doesNotThrow(() => ensureStudentCannotRename("STUDENT", undefined));
  // Non-student roles allowed
  assert.doesNotThrow(() =>
    ensureStudentCannotRename("TRAINER", "Trainer Updated Name"),
  );
});

test("Password hashing and verification with bcryptjs", async () => {
  const hash = await hashPassword("SmartLMS@2026");
  assert.notEqual(hash, "SmartLMS@2026");
  assert.equal(await verifyPassword("SmartLMS@2026", hash), true);
  assert.equal(await verifyPassword("WrongPassword", hash), false);
});

test("JWT signing and verification preserves role and email", () => {
  const token = signAuthToken({
    userId: "u_1",
    role: "TRAINER",
    email: "dawitbekele@trainer.dev",
  });
  const decoded = verifyAuthToken(token);
  assert.equal(decoded.userId, "u_1");
  assert.equal(decoded.role, "TRAINER");
  assert.equal(decoded.email, "dawitbekele@trainer.dev");
});

test("Pure-TS QR matrix and SVG generation produces valid QR SVG markup", () => {
  const matrix = generateQrMatrix(
    "http://localhost:3000/verify/CERT-QR-TEST123",
  );
  assert.ok(matrix.length >= 21);
  assert.equal(matrix.length, matrix[0].length);

  const svg = generateQrSvg(
    "http://localhost:3000/verify/CERT-QR-TEST123",
    240,
  );
  assert.ok(svg.startsWith("<svg"));
  assert.ok(svg.includes("<rect"));
  assert.ok(svg.endsWith("</svg>"));
});

test("Certificate PDF generator creates valid PDF with student, course, ID and embedded QR", async () => {
  const tmpPdf = path.join(os.tmpdir(), `smartlms-test-cert-${Date.now()}.pdf`);
  await generateCertificatePdf({
    certificateNumber: "CERT-2026-TEST01",
    studentName: "Abebe Geta",
    studentEmail: "abebegeta@student.dev",
    studentCode: "STU-2026-001",
    courseTitle: "Modern Full-Stack Web Engineering",
    courseCode: "FSW-101",
    issueDate: new Date("2026-12-14T00:00:00Z"),
    headerTitle: "CERTIFICATE OF COMPLETION",
    subtitle: "Official Administrator-Verified Credential",
    signerName: "Desalegn Taresa",
    signerTitle: "Academic Administrator",
    accentColor: "#1D4ED8",
    footerText: "Verify via QR code",
    verificationUrl: "http://localhost:3000/verify/CERT-QR-TEST01",
    outputPath: tmpPdf,
  });

  const stat = fs.statSync(tmpPdf);
  assert.ok(stat.size > 1500, "Generated certificate PDF should exceed 1.5KB");
  const head = fs.readFileSync(tmpPdf).subarray(0, 5).toString("ascii");
  assert.equal(head, "%PDF-");
  fs.unlinkSync(tmpPdf);
});

test("Server-time QR Attendance 15-minute Present/Late/Closed classification & Jitsi room generation", () => {
  const start = new Date("2026-12-15T09:00:00.000Z");
  const end = new Date("2026-12-15T11:00:00.000Z");

  assert.equal(
    evaluateAttendanceStatus(
      new Date("2026-12-15T08:55:00.000Z"),
      start,
      end,
      15,
    ),
    "PRESENT",
  );
  assert.equal(
    evaluateAttendanceStatus(
      new Date("2026-12-15T09:15:00.000Z"),
      start,
      end,
      15,
    ),
    "PRESENT",
  );
  assert.equal(
    evaluateAttendanceStatus(
      new Date("2026-12-15T09:15:01.000Z"),
      start,
      end,
      15,
    ),
    "LATE",
  );
  assert.equal(
    evaluateAttendanceStatus(
      new Date("2026-12-15T11:00:01.000Z"),
      start,
      end,
      15,
    ),
    "CLOSED",
  );

  const r1 = buildJitsiMeetingInfo("FSW-101");
  const r2 = buildJitsiMeetingInfo("FSW-101");
  assert.ok(r1.meetingUrl.includes("SmartLMS-FSW101-"));
  assert.notEqual(r1.roomId, r2.roomId);
});

test("Vector embeddings and cosine similarity rank relevant topics higher", () => {
  const qVec = computeLocalEmbedding(
    "React hooks useState component architecture",
  );
  const relevantVec = computeLocalEmbedding(
    "React functional components use useState hook and props",
  );
  const unrelatedVec = computeLocalEmbedding(
    "PostgreSQL primary key indexing SQL relational tables",
  );

  assert.equal(qVec.length, 256);
  const relSim = cosineSimilarity(qVec, relevantVec);
  const unrelSim = cosineSimilarity(qVec, unrelatedVec);
  assert.ok(
    relSim > unrelSim,
    `Expected relevant similarity (${relSim}) > unrelated (${unrelSim})`,
  );
});

test("DOCX XML extraction, RAG chunking, Website FAQ & General Math Tutor", () => {
  const xml =
    "<w:document><w:body><w:p><w:r><w:t>Hello SmartLMS DOCX Module Content</w:t></w:r></w:p></w:body></w:document>";
  const compressed = zlib.deflateRawSync(Buffer.from(xml, "utf8"));
  const fileName = Buffer.from("word/document.xml", "utf8");
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(8, 8);
  header.writeUInt32LE(compressed.length, 18);
  header.writeUInt32LE(xml.length, 22);
  header.writeUInt16LE(fileName.length, 26);
  header.writeUInt16LE(0, 28);
  const fakeDocx = Buffer.concat([header, fileName, compressed]);

  const docxText = extractTextFromDocxBuffer(fakeDocx);
  assert.ok(docxText.includes("Hello SmartLMS DOCX Module Content"));

  const chunks = chunkModuleText(
    "Module 1",
    "Paragraph one about TypeScript.\n\nParagraph two about SQL.",
    40,
  );
  assert.ok(chunks.length >= 2);
  assert.ok(
    extractKeywords("Express REST API with PostgreSQL").includes("postgresql"),
  );
  assert.equal(
    extractTextFromUploadedFile(
      Buffer.from("Text body"),
      "text/plain",
      "notes.txt",
    ),
    "Text body",
  );

  const attFaq = matchWebsiteFaq("How can I check my attendance?", "EN");
  assert.ok(attFaq && attFaq.includes("15 minutes"));

  const liveFaq = matchWebsiteFaq("How do I join a live class?", "EN");
  assert.ok(liveFaq && liveFaq.includes("Jitsi"));

  const mathRes = trySolveMathQuery("(25 * 4 + 20) / 6");
  assert.ok(mathRes && mathRes.includes("20"));
});

test("RBAC middleware enforces role and granular Admin permissions server-side", () => {
  const adminRoleCheck = requireRoles("ADMIN", "SUPER_ADMIN");
  let errCaptured: unknown = null;
  adminRoleCheck(
    {
      user: {
        id: "s1",
        email: "abebegeta@student.dev",
        fullName: "Abebe",
        phone: null,
        role: "STUDENT",
        language: "EN",
        permissions: [],
      },
    } as never,
    {} as never,
    (err?: unknown) => {
      errCaptured = err;
    },
  );
  assert.ok(
    errCaptured instanceof Error &&
      errCaptured.message.includes("not authorized"),
  );

  const permCheck = requirePermission("MANAGE_ATTENDANCE");
  let permDenied: unknown = null;
  permCheck(
    {
      user: {
        id: "a1",
        email: "admin@admin.dev",
        fullName: "Admin",
        phone: null,
        role: "ADMIN",
        language: "EN",
        permissions: ["MANAGE_STUDENTS"],
      },
    } as never,
    {} as never,
    (err?: unknown) => {
      permDenied = err;
    },
  );
  assert.ok(
    permDenied instanceof Error &&
      permDenied.message.includes("MANAGE_ATTENDANCE"),
  );

  let superAllowed = false;
  permCheck(
    {
      user: {
        id: "sa1",
        email: "super@superadmin.dev",
        fullName: "Super",
        phone: null,
        role: "SUPER_ADMIN",
        language: "EN",
        permissions: ["*"],
      },
    } as never,
    {} as never,
    (err?: unknown) => {
      if (!err) superAllowed = true;
    },
  );
  assert.equal(superAllowed, true);
});

test("Isolated code sandbox executes Python and JS safely and blocks restricted system APIs", async () => {
  assert.throws(
    () => validateSandboxCode("javascript", "console.log(process.env.JWT_SECRET)"),
    /Security policy blocked/,
  );
  assert.throws(
    () => validateSandboxCode("python", 'import os; os.system("ls")'),
    /Security policy blocked/,
  );

  const pyRes = await executeInIsolatedSandbox("python", "print(6 * 7)");
  assert.equal(pyRes.exitCode, 0);
  assert.equal(pyRes.stdout.trim(), "42");
  assert.equal(
    checkChallengeExpectation(pyRes.stdout, "print(6 * 7)", "42"),
    true,
  );

  const jsRes = await executeInIsolatedSandbox(
    "javascript",
    'console.log("SandboxOK")',
  );
  assert.equal(jsRes.exitCode, 0);
  assert.equal(jsRes.stdout.trim(), "SandboxOK");
});

test("Automatic quiz grader evaluates MC, True/False, Fill-Blank, and Code Challenges accurately", () => {
  const graded = gradeQuizQuestions(
    [
      {
        id: "q1",
        type: "MULTIPLE_CHOICE",
        correctAnswer: "Option A",
        explanation: "Exp 1",
        points: 25,
      },
      {
        id: "q2",
        type: "TRUE_FALSE",
        correctAnswer: "True",
        explanation: "Exp 2",
        points: 25,
      },
      {
        id: "q3",
        type: "FILL_BLANK",
        correctAnswer: "Python",
        explanation: "Exp 3",
        points: 25,
      },
      {
        id: "q4",
        type: "CODE_CHALLENGE",
        correctAnswer: "<h1>",
        explanation: "Exp 4",
        points: 25,
      },
    ],
    {
      q1: "Option A",
      q2: "true",
      q3: "python",
      q4: "<h1>Hello</h1>",
    },
    70,
  );
  assert.equal(graded.scorePct, 100);
  assert.equal(graded.passed, true);
  assert.equal(
    graded.feedback.every((f) => f.isCorrect),
    true,
  );
});

test("All 20 courses have 17-part structured lessons and 20 bespoke 10-field practical projects", () => {
  assert.equal(COURSE_CATALOG.length, 20);
  assert.equal(COURSE_PROJECTS.length, 20);

  for (const course of COURSE_CATALOG) {
    assert.ok(course.lessonTopics.length >= 3, `${course.code} should have 3+ lessons`);
    for (let i = 0; i < course.lessonTopics.length; i++) {
      const rich = buildRichLessonContent(course, course.lessonTopics[i], i);
      assert.ok(rich.structured.introduction.length > 40);
      assert.ok(rich.structured.objectives.length >= 3);
      assert.ok(rich.structured.background.length > 40);
      assert.ok(rich.structured.detailedExplanation.whatItIs.length > 20);
      assert.ok(rich.structured.detailedExplanation.whyItMatters.length > 20);
      assert.ok(rich.structured.detailedExplanation.howItWorks.length > 20);
      assert.ok(rich.structured.detailedExplanation.whereItIsUsed.length > 20);
      assert.ok(rich.structured.stepByStep.length >= 4);
      assert.ok(rich.structured.terminology.length >= 3);
      assert.ok(rich.structured.practicalExamples.length >= 2);
      assert.ok(rich.structured.codeWalkthroughs.length >= 1);
      assert.ok(rich.structured.codeWalkthroughs[0].lineByLine.length >= 2);
      assert.ok(rich.structured.realWorldApps.length >= 3);
      assert.ok(rich.structured.commonMistakes.length >= 3);
      assert.ok(rich.structured.bestPractices.length >= 3);
      assert.ok(rich.structured.exercises.length >= 2);
      assert.ok(rich.structured.summaryTakeaways.length >= 3);
      assert.equal(rich.structured.practiceQuestions.length, 4);
      assert.ok(rich.markdown.includes("Introduction"));
    }

    const proj = COURSE_PROJECTS.find((p) => p.courseCode === course.code);
    assert.ok(proj, `Missing final project for ${course.code}`);
    assert.ok(proj!.title.length > 5);
    assert.ok(proj!.description.length > 20);
    assert.ok(proj!.objectives.length >= 2);
    assert.ok(proj!.requiredFeatures.length >= 3);
    assert.ok(proj!.technicalRequirements.length >= 2);
    assert.ok(proj!.stepByStepInstructions.length >= 4);
    assert.ok(proj!.expectedResult.length > 15);
    assert.ok(proj!.submissionInstructions.length > 15);
    const totalWeight = proj!.evaluationCriteria.reduce((acc, c) => acc + c.weightPct, 0);
    assert.equal(totalWeight, 100, `Rubric weights must equal 100% for ${course.code}`);
  }
});

test("6-condition certificate eligibility gate blocks premature certificates until practical project is APPROVED", () => {
  // Completed lessons, quizzes & final exam, but project NOT yet assigned/approved
  const withoutProject = evaluateCertificateConditions({
    certificateAutoIssue: true,
    lessonsCompleted: 3,
    lessonsTotal: 3,
    lessonQuizzesPassed: 3,
    lessonQuizzesTotal: 3,
    requireFinalExamForCertificate: true,
    finalExamPassed: true,
    requireProjectForCertificate: true,
    projectExists: true,
    projectAssigned: false,
    projectSubmitted: false,
    projectApproved: false,
  });
  assert.equal(withoutProject.readyForProjectAssignment, true);
  assert.equal(withoutProject.eligibleForCertificate, false);

  // Submitted, awaiting Trainer/Admin review -> MUST NOT issue certificate
  const awaitingApproval = evaluateCertificateConditions({
    certificateAutoIssue: true,
    lessonsCompleted: 3,
    lessonsTotal: 3,
    lessonQuizzesPassed: 3,
    lessonQuizzesTotal: 3,
    requireFinalExamForCertificate: true,
    finalExamPassed: true,
    requireProjectForCertificate: true,
    projectExists: true,
    projectAssigned: true,
    projectSubmitted: true,
    projectApproved: false,
    projectStatus: "SUBMITTED",
  });
  assert.equal(awaitingApproval.eligibleForCertificate, false);
  assert.ok(awaitingApproval.missingRequirements.some((m) => m.includes("approval")));

  // All 6 conditions satisfied with APPROVED project -> Eligible!
  const approved = evaluateCertificateConditions({
    certificateAutoIssue: true,
    lessonsCompleted: 3,
    lessonsTotal: 3,
    lessonQuizzesPassed: 3,
    lessonQuizzesTotal: 3,
    requireFinalExamForCertificate: true,
    finalExamPassed: true,
    requireProjectForCertificate: true,
    projectExists: true,
    projectAssigned: true,
    projectSubmitted: true,
    projectApproved: true,
    projectStatus: "APPROVED",
  });
  assert.equal(approved.eligibleForCertificate, true);
  assert.equal(approved.missingRequirements.length, 0);

  // Course with project disabled -> eligible after lessons + quizzes + final exam
  const projectOptional = evaluateCertificateConditions({
    certificateAutoIssue: true,
    lessonsCompleted: 3,
    lessonsTotal: 3,
    lessonQuizzesPassed: 3,
    lessonQuizzesTotal: 3,
    requireFinalExamForCertificate: true,
    finalExamPassed: true,
    requireProjectForCertificate: false,
    projectExists: true,
    projectAssigned: false,
    projectSubmitted: false,
    projectApproved: false,
  });
  assert.equal(projectOptional.eligibleForCertificate, true);
});

test("Project file upload validation enforces strict extension allowlist and 15MB limit", () => {
  assert.equal(validateProjectUpload("portfolio.zip", 1024).valid, true);
  assert.equal(validateProjectUpload("report.pdf", 2048).valid, true);
  assert.equal(validateProjectUpload("screen.png", 512).valid, true);
  assert.equal(validateProjectUpload("main.py", 120).valid, true);
  assert.equal(validateProjectUpload("malware.exe", 1024).valid, false);
  assert.equal(validateProjectUpload("script.sh", 1024).valid, false);
  assert.equal(validateProjectUpload("empty.zip", 0).valid, false);
  assert.equal(validateProjectUpload("huge.zip", 16 * 1024 * 1024).valid, false);
});

test("AI lesson explainer, practice generator/sandbox grader, and verified video recommendations", async () => {
  const pyCourse = COURSE_CATALOG.find((c) => c.code === "PY-105")!;
  const rich = buildRichLessonContent(pyCourse, pyCourse.lessonTopics[0], 0);
  const lessonObj = {
    id: "les_py_1",
    title: pyCourse.lessonTopics[0].title,
    overview: pyCourse.lessonTopics[0].summary,
    explanationMarkdown: rich.markdown,
    challengePrompt: "Print 25",
    challengeLanguage: "python",
    challengeTestsJson: { expectedOutputContains: "25" },
    structuredContent: rich.structured,
  };

  const simpler = await explainLessonWithAi({
    lesson: lessonObj,
    courseTitle: pyCourse.title,
    languageTag: "Python",
    mode: "simpler",
    language: "EN",
  });
  assert.ok(simpler.explanation.includes("Simple Explanation"));

  const compared = await explainLessonWithAi({
    lesson: lessonObj,
    courseTitle: pyCourse.title,
    languageTag: "Python",
    mode: "compare",
    compareWith: "JavaScript",
    language: "EN",
  });
  assert.ok(compared.explanation.includes("JavaScript"));

  const practice = await generatePracticeQuestions({
    courseTitle: pyCourse.title,
    courseCode: pyCourse.code,
    languageTag: "Python",
    lesson: lessonObj,
    difficulty: "MEDIUM",
    count: 5,
  });
  assert.equal(practice.length, 5);
  assert.equal(practice[4].type, "CODE_CHALLENGE");

  const graded = await gradePracticeQuestions(practice, {
    "pq-1": practice[0].correctAnswer,
    "pq-2": "True",
    "pq-3": "PY-105",
    "pq-4": practice[3].correctAnswer,
    "pq-5": "print(5 * 5)",
  });
  assert.equal(graded.scorePct, 100);
  assert.ok(graded.feedback[4].sandboxOutput?.includes("25"));

  const recs = buildVerifiedVideoRecommendations({
    lessonTitle: "Python Loops",
    courseTitle: pyCourse.title,
    languageTag: "Python",
    existingDocsUrl: pyCourse.docsUrl,
    existingEmbedUrl: pyCourse.embedUrl,
  });
  assert.ok(recs.some((r) => r.type === "OFFICIAL_DOCS" && r.url.includes("python.org")));
  assert.ok(recs.some((r) => r.type === "VERIFIED_SEARCH_LINK"));
});
