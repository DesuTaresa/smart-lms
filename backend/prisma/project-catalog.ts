import { CourseProjectBlueprint, EvaluationCriterion } from './lesson-types';

const DEFAULT_RUBRIC = (conceptLabel: string): EvaluationCriterion[] => [
  { name: 'Required Features Completion', weightPct: 25, description: 'All listed user-facing and functional requirements are implemented and demonstrable.' },
  { name: 'Correctness & Edge Cases', weightPct: 20, description: 'Logic produces accurate results and handles empty/invalid inputs gracefully.' },
  { name: 'Code Quality & Readability', weightPct: 15, description: 'Clean naming, modular structure, comments where helpful, and zero dead code.' },
  { name: 'Functionality & UX', weightPct: 15, description: 'Smooth execution with clear output, error handling, and responsive interaction.' },
  { name: 'Project Organization', weightPct: 10, description: 'Logical folder structure, README documentation, and clear setup instructions.' },
  { name: `Application of ${conceptLabel}`, weightPct: 15, description: `Demonstrates authentic mastery of ${conceptLabel} techniques taught in this course.` }
];

export const COURSE_PROJECTS: CourseProjectBlueprint[] = [
  {
    courseCode: 'HTML-101',
    title: 'Accessible Personal Portfolio & Registration Form',
    description: 'Build a multi-section personal portfolio website using pure semantic HTML5 landmarks, media metadata, tables, and an accessible contact/registration form.',
    objectives: [
      'Apply semantic HTML5 document structure from <!DOCTYPE html> to <footer>',
      'Organize navigation, articles, project showcases, and skills tables cleanly',
      'Build a keyboard-accessible form with native HTML5 validation'
    ],
    requiredFeatures: [
      'Header with accessible <nav> linking to About, Skills, Projects, and Contact sections',
      'About section with semantic headings, bio, and profile image with descriptive alt text',
      'Projects showcase using <article> elements and external links',
      'Skills/Experience table using <thead>, <tbody>, <th scope="col">, and <td>',
      'Contact/Registration form with paired <label for>, email/tel/textarea inputs, and required validation'
    ],
    technicalRequirements: [
      'Valid HTML5 markup (index.html)',
      'Zero misused <div> containers where semantic tags exist',
      'Proper meta charset, viewport, and page <title>',
      'Optional minimal CSS only if keeping layout readable (HTML semantics are graded primarily)'
    ],
    stepByStepInstructions: [
      'Create a project folder with index.html and an assets/ directory.',
      'Write the document skeleton with <!DOCTYPE html>, <html lang="en">, meta tags, and <title>.',
      'Implement <header> + <nav> with working anchor links (#about, #projects, #contact).',
      'Populate <main> with semantic <section>, <article>, and a properly scoped <table>.',
      'Add an accessible <form> containing at least 4 validated input controls and a submit <button>.',
      'Validate markup structure, test keyboard tab navigation, and push to GitHub or zip your folder.'
    ],
    expectedResult: 'A clean, accessible, multi-section HTML5 portfolio website that navigates smoothly via anchor links and validates user form entries natively.',
    evaluationCriteria: DEFAULT_RUBRIC('Semantic HTML5 & Forms'),
    deadlineDays: 14,
    submissionInstructions: 'Submit your GitHub repository URL or upload a .zip containing index.html and README.md. Include a short live URL or screenshot showing all sections.',
    autoTestConfig: { language: 'html', requiredTokens: ['<!doctype html>', '<header', '<nav', '<main', '<form', '<label', '<footer'], sampleNote: 'Checks for core semantic HTML5 landmarks and form labels.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'CSS-102',
    title: 'Responsive SaaS Product Landing Page',
    description: 'Design and style a visually polished multi-band SaaS landing page powered by CSS custom properties, Flexbox navigation, CSS Grid feature cards, and hover transitions.',
    objectives: [
      'Build a reusable design-token system using :root CSS custom properties',
      'Combine Flexbox (1D headers/footers) and CSS Grid (2D card/pricing matrices)',
      'Create balanced typography, spacing rhythm, and crisp visual hierarchy'
    ],
    requiredFeatures: [
      'Sticky Flexbox top navigation bar with brand mark, links, and CTA button',
      'Hero section with headline, supporting copy, dual buttons, and visual callout',
      'Feature grid using CSS Grid repeat(auto-fit, minmax(...))',
      '3-tier pricing comparison cards with highlighted recommended tier',
      'Smooth CSS transitions on interactive buttons and cards'
    ],
    technicalRequirements: [
      'Separate index.html and styles.css files',
      'CSS reset with box-sizing: border-box',
      'At least 5 CSS custom properties inside :root',
      'No inline style attributes or external CSS frameworks'
    ],
    stepByStepInstructions: [
      'Define color, spacing, font, and radius tokens inside :root.',
      'Build the Flexbox header and hero band with clear typography scale.',
      'Implement the auto-fit CSS Grid features section.',
      'Create the 3-column pricing grid and footer.',
      'Add :hover and :focus-visible transitions and verify spacing across widths.',
      'Package files and deploy via GitHub Pages or upload as ZIP.'
    ],
    expectedResult: 'A polished, framework-free landing page demonstrating disciplined box-model sizing, Flexbox alignment, and CSS Grid layouts.',
    evaluationCriteria: DEFAULT_RUBRIC('CSS3 Flexbox & Grid'),
    deadlineDays: 14,
    submissionInstructions: 'Provide a GitHub repo link, optional live URL, and/or ZIP containing index.html, styles.css, and screenshots.',
    autoTestConfig: { language: 'html', requiredTokens: [':root', 'display: flex', 'display: grid', 'box-sizing'], sampleNote: 'Verifies CSS variables, Flexbox, Grid, and box-sizing rules.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'RWD-103',
    title: 'Mobile-First Accessible Community Portal',
    description: 'Build a responsive, WCAG-conscious multi-device information portal (e.g., clinic, school, or training center) that adapts cleanly from 360px phones to 1440px desktops.',
    objectives: [
      'Implement mobile-first CSS with progressive min-width breakpoints',
      'Scale images, typography, and tables cleanly with zero horizontal scrolling',
      'Meet WCAG AA contrast, focus visibility, and ARIA labeling guidelines'
    ],
    requiredFeatures: [
      'Mobile-friendly navigation drawer/menu toggling cleanly on small screens',
      'Fluid typography using clamp() or rem units',
      'Adaptive 1 -> 2 -> 3 column card layouts at 640px and 1024px breakpoints',
      'Responsive media containers and accessible skip-to-content link',
      'High-contrast light/dark friendly color palette with visible keyboard focus rings'
    ],
    technicalRequirements: [
      'Semantic HTML5 + mobile-first CSS3',
      'At least two @media (min-width: ...) breakpoints',
      'No horizontal overflow at 360px viewport width',
      'Documented contrast/accessibility self-check in README'
    ],
    stepByStepInstructions: [
      'Draft single-column mobile styles first (360px baseline).',
      'Add responsive viewport meta tag and fluid container sizing.',
      'Layer tablet (640px/768px) and desktop (1024px) CSS Grid/Flexbox refinements.',
      'Add skip link, ARIA labels on icon buttons, and :focus-visible styling.',
      'Test across mobile, tablet, and desktop widths and attach screenshots.'
    ],
    expectedResult: 'A zero-overflow, keyboard-friendly portal that delivers readable layout ergonomics on every screen size.',
    evaluationCriteria: DEFAULT_RUBRIC('Responsive Design & WCAG Accessibility'),
    deadlineDays: 14,
    submissionInstructions: 'Submit GitHub URL, live preview link, and desktop + mobile screenshots (PNG/JPG) or ZIP archive.',
    autoTestConfig: { language: 'html', requiredTokens: ['@media', 'min-width', 'aria-', 'focus-visible'], sampleNote: 'Checks media queries, ARIA attributes, and focus styles.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'JS-104',
    title: 'Interactive Quiz & Task Manager Web App',
    description: 'Develop a pure JavaScript ES6+ application combining either a persistent To-Do Manager or Interactive Timed Quiz / Calculator with dynamic DOM rendering and localStorage.',
    objectives: [
      'Manipulate DOM state safely with event delegation and pure helper functions',
      'Use ES6+ array methods (map, filter, reduce) and async/await cleanly',
      'Persist user data across page reloads using localStorage'
    ],
    requiredFeatures: [
      'Create, toggle/complete, edit, filter (All/Active/Done), and delete items OR quiz questions',
      'Real-time counter and progress summary computed via .filter() / .reduce()',
      'Persistent localStorage save & restore with JSON error handling',
      'Input validation preventing empty entries with clear inline feedback',
      'Clean separation of state logic, DOM rendering, and event listeners'
    ],
    technicalRequirements: [
      'Vanilla ES6+ JavaScript (no frontend framework required)',
      'Zero console errors during normal and empty-input flows',
      'Use const/let properly (no var), arrow functions, and event listeners',
      'Responsive UI styled with clean CSS'
    ],
    stepByStepInstructions: [
      'Choose either the Task Manager, Interactive Quiz Engine, or Scientific Calculator track.',
      'Design your state array/object and localStorage helper functions.',
      'Implement a single render() function derived cleanly from state.',
      'Wire form submission, filtering, and delete actions via addEventListener.',
      'Test edge cases (empty inputs, corrupted storage, page refresh).'
    ],
    expectedResult: 'A fast, interactive browser application that updates the DOM dynamically and retains user state after refresh.',
    evaluationCriteria: DEFAULT_RUBRIC('ES6+ JavaScript & DOM'),
    deadlineDays: 14,
    submissionInstructions: 'Submit your GitHub repo URL, live demo link (if hosted), and/or code snippet/ZIP with screenshots.',
    autoTestConfig: { language: 'javascript', requiredTokens: ['addeventlistener', 'filter', 'localstorage'], sampleNote: 'Checks event listeners, array transforms, and localStorage persistence.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'PY-105',
    title: 'CLI Student Management & Expense Tracker',
    description: 'Build a modular Python 3 command-line application (Student Grade Manager OR Personal Expense Tracker) featuring OOP classes, JSON/CSV persistence, validation, and summary reports.',
    objectives: [
      'Structure Python code cleanly with functions, type hints, and OOP classes',
      'Persist and load records safely using JSON or CSV files',
      'Handle invalid user input gracefully using try/except blocks'
    ],
    requiredFeatures: [
      'Interactive menu supporting Add, List, Search, Update, Delete, and Summary Report',
      'Data model implemented using Python class or dataclass',
      'Automatic file save/load (JSON or CSV) creating the file if missing',
      'Statistics report (average/min/max grade OR monthly spend by category)',
      'Robust validation rejecting negative amounts, empty names, or non-numeric menu input'
    ],
    technicalRequirements: [
      'Python 3.10+ using standard library modules (json, csv, dataclasses, pathlib)',
      'Type annotations on primary functions and methods',
      'Modular separation (models, storage, CLI loop)',
      'Sample run transcript or unit test included'
    ],
    stepByStepInstructions: [
      'Define a Student or Expense class with validation rules.',
      'Write save_records() and load_records() helpers with FileNotFoundError handling.',
      'Build CRUD functions returning clear status messages.',
      'Add a reporting function calculating totals, averages, and category breakdowns.',
      'Write at least 3 assertion tests and document execution instructions.'
    ],
    expectedResult: 'A crash-proof Python CLI system storing real records to disk and generating accurate summary analytics.',
    evaluationCriteria: DEFAULT_RUBRIC('Python Functions, OOP & File I/O'),
    deadlineDays: 14,
    submissionInstructions: 'Submit GitHub repository URL or upload .py files / .zip plus sample output screenshot or PDF notes.',
    autoTestConfig: { language: 'python', requiredTokens: ['class ', 'def ', 'try:', 'except'], sampleNote: 'Verifies modular OOP Python functions and exception handling.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'C-106',
    title: 'Memory-Safe Student Records CLI in C',
    description: 'Write a compiled C program managing dynamic arrays of student structs with pointer arithmetic, file persistence, input bounds checking, and zero memory leaks.',
    objectives: [
      'Model structured records with C typedef struct',
      'Allocate, resize, and properly free heap memory with malloc/realloc/free',
      'Compile cleanly with zero warnings under gcc -Wall -Wextra'
    ],
    requiredFeatures: [
      'Menu-driven Add, Display, Search by ID, Update, Delete, and Average GPA calculation',
      'Dynamic array growth using malloc/realloc with NULL checks',
      'Binary or CSV text persistence using fopen/fclose',
      'Safe bounded string input (fgets) instead of unsafe gets()',
      'Complete memory cleanup freeing heap allocations before exit'
    ],
    technicalRequirements: [
      'Standard C11 compilable with gcc -Wall -Wextra -std=c11',
      'No compiler warnings and no uninitialized pointer dereferences',
      'Makefile or clear build command documented in README'
    ],
    stepByStepInstructions: [
      'Define typedef struct Student with fixed bounded char arrays and numeric fields.',
      'Implement dynamic list push/resize helper checking realloc return safely.',
      'Add CRUD operations passing pointers cleanly.',
      'Persist records to students.csv and reload on startup.',
      'Compile with gcc -Wall -Wextra and test invalid menu inputs.'
    ],
    expectedResult: 'A fast, warning-free C CLI program demonstrating structs, pointers, dynamic heap memory, and safe file I/O.',
    evaluationCriteria: DEFAULT_RUBRIC('C Pointers, Structs & Memory Management'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub repo or upload .c/.h source files / ZIP with build output screenshot.',
    autoTestConfig: { language: 'c', requiredTokens: ['struct', 'malloc', 'free', 'printf'], sampleNote: 'Checks struct modeling, heap allocation, and cleanup.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'CPP-201',
    title: 'STL Library Inventory & Checkout Manager',
    description: 'Design an object-oriented C++17 application managing books, members, and loan history using STL containers (std::vector, std::unordered_map), smart pointers, and RAII.',
    objectives: [
      'Apply encapsulation, const-correctness, and RAII across C++ classes',
      'Select optimal STL containers and algorithms (std::sort, std::find_if)',
      'Manage ownership safely with std::unique_ptr or value semantics'
    ],
    requiredFeatures: [
      'Book and Member classes with constructors, getters, and validation',
      'Fast lookup by ISBN/ID via std::unordered_map',
      'Search, sort by title/author, borrow, and return workflows',
      'Automatic file save/load using std::ifstream / std::ofstream',
      'Exception handling for duplicate ISBNs or unavailable items'
    ],
    technicalRequirements: [
      'Modern C++17 compilable with g++ -std=c++17 -Wall -Wextra',
      'Header (.hpp) and implementation (.cpp) separation',
      'Zero raw owning new/delete calls (prefer STL/smart pointers)'
    ],
    stepByStepInstructions: [
      'Design Book, Member, and LibraryManager class headers.',
      'Store catalog inside std::unordered_map and filtered views in std::vector.',
      'Implement borrow/return invariants checking availability.',
      'Add RAII file persistence and sorting report.',
      'Compile cleanly and verify error cases with sample input.'
    ],
    expectedResult: 'A clean, modern C++17 system showcasing OOP design, STL containers, and deterministic resource management.',
    evaluationCriteria: DEFAULT_RUBRIC('C++17 OOP & STL'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub repo URL or ZIP containing .hpp/.cpp files and build instructions.',
    autoTestConfig: { language: 'cpp', requiredTokens: ['class ', 'std::vector', 'std::cout'], sampleNote: 'Verifies C++ class modeling and STL container usage.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'JAVA-202',
    title: 'OOP Banking & Transaction Ledger Engine',
    description: 'Develop a modular Java application modeling accounts (Savings/Checking), interfaces, custom exceptions, Java Streams reporting, and transaction history.',
    objectives: [
      'Apply inheritance, interfaces, and polymorphism cleanly',
      'Enforce domain invariants via custom checked/unchecked exceptions',
      'Generate transaction summaries using Java Collections & Streams API'
    ],
    requiredFeatures: [
      'Account interface/abstract base class with SavingsAccount and CheckingAccount subclasses',
      'Deposit, withdraw, and atomic transfer operations preventing negative balances',
      'Immutable Transaction ledger stored in ArrayList/HashMap',
      'Stream-based filtering for large transactions, totals, and account statements',
      'Console runner demonstrating happy paths and exception handling'
    ],
    technicalRequirements: [
      'Java 17+ compiling cleanly with javac',
      'Organized package structure (model, service, exception)',
      'BigDecimal or integer-cent precision (avoid floating point rounding errors for money)'
    ],
    stepByStepInstructions: [
      'Create custom InsufficientFundsException and InvalidAmountException classes.',
      'Implement Account base class and polymorphic Savings/Checking interest/fee rules.',
      'Build BankService managing accounts in a HashMap<String, Account>.',
      'Use Stream API to produce account summaries and audit logs.',
      'Run a Main demo scenario verifying transfers and rejected overdrafts.'
    ],
    expectedResult: 'An enterprise-style Java domain engine exhibiting clean OOP contracts, exception safety, and accurate ledger reporting.',
    evaluationCriteria: DEFAULT_RUBRIC('Java OOP, Collections & Streams'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub repository URL or ZIP containing src/ Java files and sample output screenshot.',
    autoTestConfig: { language: 'java', requiredTokens: ['class ', 'public static void main', 'hashmap'], sampleNote: 'Checks Java class structure, main runner, and collections.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'PHP-203',
    title: 'Secure PDO Support Ticket & Feedback Portal',
    description: 'Build a PHP 8+ server-side web application using PDO prepared statements, session authentication, CSRF tokens, HTML escaping, and JSON REST endpoints.',
    objectives: [
      'Build secure CRUD flows backed by MySQL/SQLite via PDO',
      'Prevent SQL injection, XSS, and CSRF consistently',
      'Expose clean JSON API responses with accurate HTTP status codes'
    ],
    requiredFeatures: [
      'Create, list, filter by status, update status, and delete support tickets',
      'Parameterized PDO prepared statements on 100% of queries',
      'Output escaping with htmlspecialchars() everywhere user content renders',
      'Server-side validation + CSRF token verification on POST forms',
      'JSON endpoint returning ticket summary counts'
    ],
    technicalRequirements: [
      'PHP 8.0+ with declare(strict_types=1);',
      'SQL schema setup script (schema.sql)',
      'Clear separation of DB connection, controller logic, and view templates'
    ],
    stepByStepInstructions: [
      'Design schema.sql for users and tickets tables.',
      'Create db.php initializing PDO with ERRMODE_EXCEPTION.',
      'Implement ticket submission and listing using prepared statements.',
      'Add CSRF token generation/verification and htmlspecialchars() escaping.',
      'Expose /api/tickets.php returning clean JSON statistics.'
    ],
    expectedResult: 'A production-minded PHP web portal resistant to SQLi/XSS and structured cleanly with PDO and JSON responses.',
    evaluationCriteria: DEFAULT_RUBRIC('PHP 8+ & PDO Security'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub URL or ZIP archive containing PHP source, schema.sql, and screenshots.',
    autoTestConfig: { language: 'php', requiredTokens: ['<?php', 'prepare(', 'htmlspecialchars'], sampleNote: 'Checks PHP tags, prepared statements, and XSS escaping.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'SQL-107',
    title: 'School Management Relational Database & Queries',
    description: 'Design a normalized 3NF PostgreSQL/MySQL schema for a complete School Management System with tables, constraints, indexes, sample seed data, and 12 analytical SQL queries.',
    objectives: [
      'Normalize entities (students, teachers, classes, courses, enrollments, grades, attendance) to 3NF',
      'Enforce referential integrity using primary keys, foreign keys, UNIQUE, and CHECK constraints',
      'Write JOIN, subquery, window/aggregation queries and verify indexes with EXPLAIN'
    ],
    requiredFeatures: [
      'ER diagram (PNG/PDF/Mermaid) depicting relationships and cardinality',
      'DDL script (schema.sql) creating at least 7 normalized tables with constraints',
      'Seed script (seed.sql) inserting realistic non-sensitive demo rows',
      '12 analytical queries covering INNER/LEFT JOIN, GROUP BY/HAVING, subqueries, and CTEs',
      'At least 3 targeted B-tree indexes with brief EXPLAIN performance notes'
    ],
    technicalRequirements: [
      'Valid PostgreSQL or MySQL 8+ SQL scripts',
      'Proper foreign key ON DELETE behaviors',
      'Clean naming conventions (snake_case) and comments explaining each query'
    ],
    stepByStepInstructions: [
      'Sketch entities and cardinality in an ER diagram.',
      'Write schema.sql with PK, FK, NOT NULL, UNIQUE, and CHECK constraints.',
      'Create seed.sql populating students, teachers, courses, enrollments, and attendance.',
      'Author 12 practical reports (top students, attendance rates, teacher load, un-enrolled courses).',
      'Add indexes and document query plans in README.md.'
    ],
    expectedResult: 'A complete, normalized relational database package ready to execute cleanly on PostgreSQL or MySQL.',
    evaluationCriteria: DEFAULT_RUBRIC('SQL Modeling, JOINs & Indexing'),
    deadlineDays: 14,
    submissionInstructions: 'Submit GitHub repo URL or upload schema.sql, seed.sql, queries.sql, and ER diagram (PDF/PNG).',
    autoTestConfig: { language: 'javascript', requiredTokens: ['create table', 'foreign key', 'join', 'group by'], sampleNote: 'Checks DDL table definitions, foreign keys, JOINs, and aggregations.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'REACT-204',
    title: 'Dynamic Task & Learning Analytics Dashboard',
    description: 'Build a responsive React.js application featuring reusable components, custom hooks, search/category filtering, state persistence or API integration, and loading/error states.',
    objectives: [
      'Decompose complex interfaces into reusable typed React components',
      'Manage derived state, forms, and effects cleanly using React hooks',
      'Handle empty, loading, and validation error states gracefully'
    ],
    requiredFeatures: [
      'Dashboard overview with live KPI cards computed from state',
      'Full CRUD workflow (create, edit, status toggle, delete) with confirmation dialog',
      'Live search, status/priority filtering, and sorting controls',
      'Accessible modal or inline drawer form with field-level validation',
      'Dark/light theme toggle and responsive mobile layout'
    ],
    technicalRequirements: [
      'React 18+ (Vite or Next.js) with clean folder layout',
      'Custom hook encapsulating state/persistence or API fetching',
      'Zero React key warnings or console errors'
    ],
    stepByStepInstructions: [
      'Initialize React project and define component hierarchy.',
      'Build reusable KPI card, filter bar, task item, and modal components.',
      'Implement custom hook managing CRUD + localStorage or REST API sync.',
      'Add search, filter, sort, and responsive mobile drawer/layout.',
      'Run production build and verify zero TypeScript/console errors.'
    ],
    expectedResult: 'A polished, responsive React dashboard demonstrating clean component composition, hooks mastery, and real UX polish.',
    evaluationCriteria: DEFAULT_RUBRIC('React Components, Hooks & State'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub repo URL, optional deployed URL (Vercel/Netlify), and desktop/mobile screenshots.',
    autoTestConfig: { language: 'javascript', requiredTokens: ['usestate', 'useeffect', 'map('], sampleNote: 'Checks React hooks and dynamic list rendering.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'NODE-205',
    title: 'Authenticated REST API with RBAC & Validation',
    description: 'Build a production-structured Node.js + Express REST API featuring JWT auth, bcrypt password hashing, role-based access control, Zod validation, PostgreSQL/Prisma, and automated tests.',
    objectives: [
      'Design clean RESTful resources and status codes (200, 201, 400, 401, 403, 404, 409)',
      'Enforce JWT verification and strict RBAC guards on backend routes',
      'Validate every input payload and centralize error responses'
    ],
    requiredFeatures: [
      'Register/login/me auth endpoints hashing passwords with bcrypt',
      'Role-protected CRUD endpoints (e.g., Projects/Tasks/Courses) enforcing ownership',
      'Request validation via Zod or Joi returning field-level messages',
      'Rate limiting, Helmet headers, CORS allowlist, and centralized error middleware',
      'API documentation (OpenAPI/Markdown) and at least 5 automated endpoint/unit tests'
    ],
    technicalRequirements: [
      'Node.js 20+ with Express + TypeScript (preferred) or clean JS',
      'Environment variables managed via .env.example (no committed secrets)',
      'Parameterized DB queries (Prisma/pg/etc.)'
    ],
    stepByStepInstructions: [
      'Scaffold modular src/routes, src/middleware, src/lib structure.',
      'Implement bcrypt auth + JWT middleware returning sanitized user objects.',
      'Build CRUD routes with RBAC and ownership validation.',
      'Add Zod validation, rate limiter, and global error handler.',
      'Write tests verifying 401/403 unauthorized attempts and CRUD success.'
    ],
    expectedResult: 'A secure, documented REST API enforcing real authentication, validation, and database integrity.',
    evaluationCriteria: DEFAULT_RUBRIC('Node.js, Express, JWT & RBAC'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub repository URL and API docs/README with test output screenshot.',
    autoTestConfig: { language: 'javascript', requiredTokens: ['express', 'router', 'jwt'], sampleNote: 'Checks Express routing and authentication patterns.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'WEB-206',
    title: 'Full-Stack Web Application Capstone',
    description: 'Architect and deliver a complete full-stack web application uniting a React/Next.js frontend, authenticated Node/Express REST API, relational database schema, and deployment guide.',
    objectives: [
      'Integrate frontend state, backend APIs, authentication, and database storage seamlessly',
      'Implement role-aware UX and server-enforced security boundaries',
      'Prepare production builds, env configuration, and deployment documentation'
    ],
    requiredFeatures: [
      'Public landing/overview page plus authenticated dashboard',
      'User registration/login with role-based navigation and protected backend routes',
      'At least two related database models with full CRUD & search/filtering',
      'Loading, error, confirmation, and empty UI states across all screens',
      'Complete README with architecture diagram, .env.example, and deployment steps'
    ],
    technicalRequirements: [
      'Separate frontend + backend services communicating via REST API',
      'PostgreSQL/MySQL relational schema with migrations',
      'Zero committed secrets or hardcoded passwords'
    ],
    stepByStepInstructions: [
      'Define problem statement, user roles, and ER schema.',
      'Build and test backend API endpoints first with validation and RBAC.',
      'Build frontend pages connected via a centralized API client.',
      'Verify full end-to-end flow across desktop and mobile viewports.',
      'Document architecture, local setup, and deployment instructions.'
    ],
    expectedResult: 'A deployable full-stack product demonstrating end-to-end ownership across UI, API, database, and security.',
    evaluationCriteria: DEFAULT_RUBRIC('Full-Stack Integration & Security'),
    deadlineDays: 21,
    submissionInstructions: 'Submit GitHub repo URL, live deployed URL (if available), architecture PDF/diagram, and screenshots.',
    autoTestConfig: { language: 'javascript', requiredTokens: ['fetch(', 'api', 'database'], sampleNote: 'Checks frontend-to-API integration patterns.' },
    passingScorePct: 75,
    requiresHumanReview: true
  },
  {
    courseCode: 'DSA-207',
    title: 'Algorithmic Benchmark & Graph Pathfinding Toolkit',
    description: 'Implement core data structures (hash map/stack/queue/graph) and algorithms (binary search, sorting, BFS/DFS/Dijkstra, memoized DP) with Big-O benchmarks and test assertions.',
    objectives: [
      'Implement fundamental structures cleanly from scratch without relying only on library shortcuts',
      'Compare empirical runtime scaling against theoretical Big-O complexity',
      'Solve real graph shortest-path and overlapping-subproblem tasks'
    ],
    requiredFeatures: [
      'Custom Stack, Queue, and Graph adjacency list implementations',
      'Binary search + two sorting algorithms (e.g., Merge Sort vs Bubble/Insertion Sort)',
      'BFS shortest path and DFS traversal on a sample city/campus map',
      'At least one dynamic programming solution with memoization vs naive comparison',
      'Benchmark script timing inputs (n=100, 1000, 5000) and comprehensive unit tests'
    ],
    technicalRequirements: [
      'Python 3.10+ (or C++/Java/JS with clear runner)',
      'Automated test suite covering empty, single-element, duplicate, and disconnected graph cases',
      'Markdown table documenting time & space Big-O per algorithm'
    ],
    stepByStepInstructions: [
      'Implement core data structures with docstrings and complexity notes.',
      'Build search, sort, graph BFS/DFS, and DP modules.',
      'Write edge-case tests verifying correctness.',
      'Add time.perf_counter() benchmarking script comparing growth rates.',
      'Summarize findings in a short PDF or README report.'
    ],
    expectedResult: 'A verified algorithmic library backed by benchmarks and Big-O analysis demonstrating computational thinking.',
    evaluationCriteria: DEFAULT_RUBRIC('Data Structures, Algorithms & Big-O'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub URL or ZIP archive with benchmark results table/PDF.',
    autoTestConfig: { language: 'python', requiredTokens: ['def ', 'while ', 'return'], sampleNote: 'Verifies modular algorithmic implementations.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'CS-108',
    title: 'Number Systems Converter, HTTP Inspector & Git Portfolio',
    description: 'Build a Python CLI developer utility converting Binary/Decimal/Hex values and summarizing HTTP status/headers alongside a documented Git branching workflow.',
    objectives: [
      'Demonstrate fluent conversion across binary, octal, decimal, and hexadecimal',
      'Explain DNS, TCP/TLS, HTTP verbs, and response status codes clearly',
      'Use Git branches, meaningful commits, and clean .gitignore discipline'
    ],
    requiredFeatures: [
      'Interactive base converter (BIN/DEC/HEX) validating invalid digit input',
      'Two’s complement or bitwise operations mini-demo',
      'HTTP request/response status lookup guide covering 2xx, 3xx, 4xx, and 5xx',
      'Git commit log showing at least 2 feature branches merged cleanly',
      'Written diagram tracing what happens when visiting https://example.com'
    ],
    technicalRequirements: [
      'Python 3 CLI + clean Git repository with .gitignore',
      'Zero secrets or temporary cache files committed',
      'Readable README explaining architecture and sample runs'
    ],
    stepByStepInstructions: [
      'Initialize a Git repo with a proper .gitignore.',
      'Create converter feature branch, implement BIN/DEC/HEX logic, and merge.',
      'Create HTTP guide branch, add status code explanations & request trace.',
      'Add simple automated unit tests verifying conversions.',
      'Push repo or package ZIP with Git log screenshot.'
    ],
    expectedResult: 'A practical CS toolkit accompanied by clean Git history and a clear end-to-end networking walkthrough.',
    evaluationCriteria: DEFAULT_RUBRIC('CS Foundations, Networking & Git'),
    deadlineDays: 14,
    submissionInstructions: 'Submit GitHub repo URL showing branch/commit history, or ZIP with PDF diagram.',
    autoTestConfig: { language: 'python', requiredTokens: ['def ', 'bin(', 'hex('], sampleNote: 'Checks base-conversion helpers.' },
    passingScorePct: 70,
    requiresHumanReview: true
  },
  {
    courseCode: 'SEC-208',
    title: 'OWASP Web Security Audit & Sanitization Suite',
    description: 'Perform a defensive security review of a sample web API/app, document OWASP Top 10 risks with fixes, and implement input validation, output escaping, and token hashing utilities.',
    objectives: [
      'Identify SQL injection, XSS, broken access control, and insecure secret handling',
      'Implement defensive code patterns (parameterization, escaping, SHA-256 token hashing, rate limits)',
      'Write a professional security remediation report with severity ratings'
    ],
    requiredFeatures: [
      'Security audit report covering at least 6 OWASP Top 10 vulnerabilities with remediation code',
      'Utility module sanitizing HTML output, checking password strength, and hashing reset tokens (SHA-256/bcrypt)',
      'Before-and-after examples showing vulnerable vs parameterized SQL & escaped HTML',
      'Unit tests verifying malicious payloads (`<script>`, `\' OR 1=1--`) are neutralized safely',
      'Secure deployment checklist (.env hygiene, CORS, Helmet headers, audit logs)'
    ],
    technicalRequirements: [
      'Strictly defensive, authorized local samples only (never target real external systems)',
      'Python or Node.js runnable test suite',
      'PDF or Markdown audit report with clear severity labels'
    ],
    stepByStepInstructions: [
      'Analyze provided/self-written intentionally insecure local demo snippet.',
      'Document each vulnerability, risk level, impact, and remediation.',
      'Implement defensive sanitization, hashing, and authorization guard helpers.',
      'Write automated tests proving payloads are safely handled.',
      'Compile report and code into a structured submission.'
    ],
    expectedResult: 'A verified defensive security toolkit and executive-ready remediation report aligned with OWASP Top 10.',
    evaluationCriteria: DEFAULT_RUBRIC('OWASP Web Security Defense'),
    deadlineDays: 16,
    submissionInstructions: 'Submit GitHub URL or ZIP containing defensive utility code, tests, and PDF/MD audit report.',
    autoTestConfig: { language: 'python', requiredTokens: ['hashlib', 'def ', 'return'], sampleNote: 'Checks cryptographic hashing and defensive helper functions.' },
    passingScorePct: 75,
    requiresHumanReview: true
  },
  {
    courseCode: 'AI-301',
    title: 'Grounded Document RAG Q&A Prototype',
    description: 'Build a working Retrieval-Augmented Generation (RAG) prototype that chunks uploaded documents, computes vector/TF-IDF embeddings, retrieves top-k snippets via cosine similarity, and answers with citations.',
    objectives: [
      'Implement document ingestion, overlapping text chunking, and vector similarity search',
      'Return grounded citations linking every claim to its source chunk',
      'Explicitly express uncertainty when documents lack the requested answer'
    ],
    requiredFeatures: [
      'Text/Markdown document loader splitting content into clean semantic chunks',
      'Embedding & cosine similarity retriever returning top-3 ranked snippets with scores',
      'Q&A interface showing grounded answer + source attribution + uncertainty fallback',
      'Evaluation set of 8 test queries (6 answerable, 2 unanswerable) measuring retrieval accuracy',
      'Zero API keys hardcoded (read from environment variables)'
    ],
    technicalRequirements: [
      'Python 3.10+ or TypeScript/Node.js',
      'Works deterministically offline with TF-IDF/local vectors (LLM integration optional)',
      'Clear separation of chunker, embedder, retriever, and prompt builder'
    ],
    stepByStepInstructions: [
      'Prepare 3 small educational Markdown/TXT documents.',
      'Implement chunking preserving titles/metadata.',
      'Build cosine similarity scoring returning ranked snippets.',
      'Construct grounded answer formatter citing document + snippet.',
      'Evaluate against your 8-query test set and document limitations.'
    ],
    expectedResult: 'A reproducible RAG pipeline demonstrating accurate top-k retrieval, source citations, and responsible uncertainty handling.',
    evaluationCriteria: DEFAULT_RUBRIC('Chunking, Embeddings & RAG Safety'),
    deadlineDays: 18,
    submissionInstructions: 'Submit GitHub repo URL or ZIP with evaluation log/report PDF.',
    autoTestConfig: { language: 'python', requiredTokens: ['def ', 'cosine', 'return'], sampleNote: 'Verifies similarity scoring functions.' },
    passingScorePct: 75,
    requiresHumanReview: true
  },
  {
    courseCode: 'ML-302',
    title: 'Supervised ML Student Performance Predictor',
    description: 'Develop an end-to-end machine learning pipeline predicting student exam pass/score outcomes on a synthetic/open CSV dataset with proper train/test splits, feature scaling, and evaluation metrics.',
    objectives: [
      'Clean missing values, encode features, and split train/test sets without data leakage',
      'Train and compare at least two baseline models (e.g., Linear/Logistic Regression vs Tree)',
      'Interpret RMSE, MAE, Precision, Recall, F1-score, and feature importance honestly'
    ],
    requiredFeatures: [
      'Reproducible dataset loading + exploratory summary statistics',
      'Strict train/validation/test split preventing target leakage',
      'Two trained models compared side-by-side in a metrics table',
      'Confusion matrix or residual error analysis highlighting failure cases',
      'Short discussion of overfitting, bias, and ethical limits in educational predictions'
    ],
    technicalRequirements: [
      'Python 3.10+ script or clean notebook (exported .py + PDF/MD summary)',
      'Fixed random seed for reproducibility',
      'No hardcoded test-set tuning'
    ],
    stepByStepInstructions: [
      'Generate or load a clean open CSV dataset (study hours, attendance, quiz scores).',
      'Explore distributions, missing values, and correlations.',
      'Split data cleanly and fit baseline + comparison models.',
      'Compute RMSE/MAE or Precision/Recall/F1 metrics.',
      'Write a concise evaluation report explaining model trade-offs.'
    ],
    expectedResult: 'A reproducible ML workflow delivering honest evaluation metrics and thoughtful overfitting/ethics analysis.',
    evaluationCriteria: DEFAULT_RUBRIC('ML Pipelines, Splits & Metrics'),
    deadlineDays: 18,
    submissionInstructions: 'Submit GitHub URL or ZIP with dataset/script and PDF/Markdown evaluation report.',
    autoTestConfig: { language: 'python', requiredTokens: ['def ', 'train', 'return'], sampleNote: 'Checks pipeline modularity and evaluation flow.' },
    passingScorePct: 75,
    requiresHumanReview: true
  },
  {
    courseCode: 'SWE-303',
    title: 'Tested Modular Service with CI Workflow',
    description: 'Refactor or build a layered TypeScript/Node or Python service featuring SOLID separation of concerns, automated unit + integration tests, linting/typechecking, and a GitHub Actions CI workflow.',
    objectives: [
      'Separate controllers/routes, domain services, and persistence repositories cleanly',
      'Achieve strong automated test coverage across happy paths and failure boundaries',
      'Configure repeatable CI checks (typecheck, test, build) and architecture documentation'
    ],
    requiredFeatures: [
      'Clean layered architecture with dependency injection or pure domain helpers',
      'Minimum 10 automated unit/integration tests covering edge cases & invalid inputs',
      'GitHub Actions workflow (.github/workflows/ci.yml) running lint/typecheck/test/build',
      'Structured Architecture Decision Record (ADR) explaining key design trade-offs',
      'Graceful error handling, structured logging, and .env.example config'
    ],
    technicalRequirements: [
      'TypeScript/Node.js or Python with strict typing checks',
      'All automated tests pass with exit code 0',
      'Clear CHANGELOG or release readiness checklist'
    ],
    stepByStepInstructions: [
      'Draft domain boundaries and write a short 1-page ADR.',
      'Extract business logic into pure testable service modules.',
      'Write automated tests for boundary and failure scenarios.',
      'Add GitHub Actions CI YAML running checks automatically.',
      'Attach test output log/screenshot and repository link.'
    ],
    expectedResult: 'A production-grade, well-tested software module backed by clean architecture docs and repeatable CI automation.',
    evaluationCriteria: DEFAULT_RUBRIC('Clean Architecture, Testing & CI/CD'),
    deadlineDays: 18,
    submissionInstructions: 'Submit GitHub repository URL showing CI workflow and passing test suite screenshot.',
    autoTestConfig: { language: 'javascript', requiredTokens: ['assert', 'test', 'function'], sampleNote: 'Checks automated test assertions.' },
    passingScorePct: 75,
    requiresHumanReview: true
  },
  {
    courseCode: 'MOB-209',
    title: 'Cross-Platform Course Companion Mobile App',
    description: 'Build a mobile-first React Native / Expo (or responsive PWA companion) app with stack/tab navigation, course progress views, camera/QR check-in fallback flow, and offline preference persistence.',
    objectives: [
      'Apply touch-friendly mobile ergonomics and safe-area responsive layouts',
      'Structure multi-screen navigation cleanly with typed route params',
      'Handle device permissions (camera/QR) and offline storage gracefully'
    ],
    requiredFeatures: [
      'Home/Dashboard, Courses List, Course Detail, and Profile/Settings screens',
      'Stack + Bottom Tab navigation with clear active indicators',
      'Camera/QR attendance mock or real scanner screen with manual fallback when denied',
      'Local persistence saving bookmarks or language/theme preference across restarts',
      'Touch targets >= 44px with verified 360px mobile viewport screenshots'
    ],
    technicalRequirements: [
      'React Native / Expo OR installable mobile-first React PWA',
      'Clean component reuse and API client abstraction',
      'Graceful loading and network-error recovery banners'
    ],
    stepByStepInstructions: [
      'Sketch mobile wireframe and screen navigation graph.',
      'Build reusable mobile header, card, tab bar, and empty-state components.',
      'Implement camera/QR permission flow with graceful denied-state manual entry.',
      'Persist user bookmarks/theme locally with AsyncStorage or localStorage.',
      'Test across compact screens and capture screen recordings/screenshots.'
    ],
    expectedResult: 'A smooth, mobile-ergonomic learning companion app showcasing navigation, permissions handling, and resilient offline UX.',
    evaluationCriteria: DEFAULT_RUBRIC('Mobile UI, Navigation & Permissions'),
    deadlineDays: 18,
    submissionInstructions: 'Submit GitHub repo URL, screenshots of each screen (PNG/JPG), and brief setup README.',
    autoTestConfig: { language: 'javascript', requiredTokens: ['navigation', 'screen', 'state'], sampleNote: 'Checks mobile navigation and state management.' },
    passingScorePct: 70,
    requiresHumanReview: true
  }
];
