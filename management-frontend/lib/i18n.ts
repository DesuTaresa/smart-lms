export type LangCode = 'EN' | 'OM' | 'AM';

export const LANGUAGE_LABELS: Record<LangCode, string> = {
  EN: 'English',
  OM: 'Afaan Oromoo',
  AM: 'አማርኛ'
};

export const translations = {
  EN: {
    brand: 'SmartLMS',
    portalName: 'Management & Operations Portal',
    signIn: 'Management Sign In',
    trainerRegister: 'Trainer Registration',
    signOut: 'Sign Out',
    trainerDashboard: 'Trainer Workspace',
    trainerLiveClasses: 'Live Classes',
    trainerModules: 'Modules & Uploads',
    trainerAttendance: 'Session Attendance QR',
    trainerStudents: 'Assigned Students',
    trainerProfile: 'Skills & Profile',
    adminDashboard: 'Admin Overview',
    adminUsers: 'Students & Trainers',
    adminCourses: 'Courses & Trainer Match',
    adminAttendance: 'QR Attendance Sessions',
    adminCertificates: 'Certificate Approvals',
    adminQrCodes: 'Student QR Codes',
    adminComms: 'Notifications & Reports',
    superDashboard: 'Super Admin Oversight',
    superAdmins: 'Admins & Permissions',
    superSkills: 'Skill Categories',
    superAudit: 'Security Audit Logs',
    superSettings: 'Templates & Settings',
    forgotPassword: 'Forgot Password?',
    emailHint: 'Use @trainer.dev, @admin.dev, or @superadmin.dev',
    emailError: 'Management email must use @trainer.dev, @admin.dev, or @superadmin.dev format.',
    trainerEmailError: 'Trainer email must follow namefathername@trainer.dev format.'
  },
  OM: {
    brand: 'SmartLMS',
    portalName: 'Poortaalii Bulchiinsaa fi Leenjistootaa',
    signIn: 'Seensa Bulchiinsaa',
    trainerRegister: 'Galmee Leenjisaa',
    signOut: 'Bahi',
    trainerDashboard: 'Bakka Hojii Leenjisaa',
    trainerLiveClasses: 'Kutaa Onlaayinii (Live)',
    trainerModules: 'Mojuulota Fe’i',
    trainerAttendance: 'Hirmaannaa QR',
    trainerStudents: 'Barattoota Ramadaman',
    trainerProfile: 'Ogummaa fi Piroofaayilii',
    adminDashboard: 'Daashboordii Bulchaa',
    adminCourses: 'Koorsii fi Leenjisaa Ramaduu',
    adminAttendance: 'Waltajjii Hirmaannaa QR',
    adminUsers: 'Barattoota fi Leenjiftoota',
    adminCertificates: 'Mirkaneessa Waraqaa Ragaa',
    adminQrCodes: 'Koodii QR Barattootaa',
    adminComms: 'Beeksisa fi Gabaasa',
    superDashboard: 'To’annoo Super Admin',
    superAdmins: 'Bulchitoota fi Eeyyama',
    superSkills: 'Ramaddii Ogummaa',
    superAudit: 'Galmee Odiitii Nageenyaa',
    superSettings: 'Unkaa fi Qindaa’ina',
    forgotPassword: 'Jecha Iccitii Dagattanii?',
    emailHint: 'Imeelii @trainer.dev, @admin.dev ykn @superadmin.dev fayyadamaa',
    emailError: 'Imeeliin bulchiinsaa @trainer.dev, @admin.dev ykn @superadmin.dev ta’uu qaba.',
    trainerEmailError: 'Imeeliin leenjisaa namefathername@trainer.dev ta’uu qaba.'
  },
  AM: {
    brand: 'SmartLMS',
    portalName: 'የአስተዳደር እና አሰልጣኝ ፖርታል',
    signIn: 'የአስተዳደር መግቢያ',
    trainerRegister: 'የአሰልጣኝ ምዝገባ',
    signOut: 'ውጣ',
    trainerDashboard: 'የአሰልጣኝ ዳሽቦርድ',
    trainerLiveClasses: 'የቀጥታ ክፍሎች',
    trainerModules: 'ሞጁሎች እና ፋይሎች',
    trainerAttendance: 'የክፍለ ጊዜ QR መገኘት',
    trainerStudents: 'የተመደቡ ተማሪዎች',
    trainerProfile: 'ክህሎቶች እና መገለጫ',
    adminDashboard: 'የአስተዳዳሪ አጠቃላይ እይታ',
    adminUsers: 'ተማሪዎች እና አሰልጣኞች',
    adminCourses: 'ኮርሶች እና አሰልጣኝ ምደባ',
    adminAttendance: 'የQR መገኘት ክፍለ ጊዜያት',
    adminCertificates: 'የሰርተፍኬት ማረጋገጫዎች',
    adminQrCodes: 'የተማሪ QR ኮዶች',
    adminComms: 'ማሳወቂያዎች እና ሪፖርቶች',
    superDashboard: 'የሱፐር አድሚን ቁጥጥር',
    superAdmins: 'አስተዳዳሪዎች እና ፈቃዶች',
    superSkills: 'የክህሎት ምድቦች',
    superAudit: 'የደህንነት ኦዲት መዝገብ',
    superSettings: 'ቅንብሮች እና ቴምፕሌቶች',
    forgotPassword: 'የይለፍ ቃል ረሱ?',
    emailHint: '@trainer.dev, @admin.dev ወይም @superadmin.dev ኢሜይል ይጠቀሙ',
    emailError: 'የአስተዳደር ኢሜይል በ @trainer.dev, @admin.dev ወይም @superadmin.dev መሆን አለበት።',
    trainerEmailError: 'የአሰልጣኝ ኢሜይል በ namefathername@trainer.dev ቅርጸት መሆን አለበት።'
  }
} as const;

export type ManagementDict = (typeof translations)['EN'];

export function isValidManagementEmail(email: string): boolean {
  return /^[a-z]{3,}[a-z0-9._-]*@(trainer|admin|superadmin)\.dev$/.test(email.trim().toLowerCase());
}

export function isValidTrainerEmail(email: string): boolean {
  return /^[a-z]{3,}[a-z0-9._-]*@trainer\.dev$/.test(email.trim().toLowerCase());
}
