export type SeedDifficulty = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED';
export type SeedQuestionType = 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | 'FILL_BLANK' | 'SHORT_ANSWER' | 'CODE_CHALLENGE';

export interface CourseSeedBlueprint {
  code: string;
  title: string;
  category: string;
  difficulty: SeedDifficulty;
  languageTag: string;
  durationHours: number;
  description: string;
  overview: string;
  objectives: string[];
  prerequisites: string[];
  skills: string[];
  videoUrl: string;
  embedUrl: string;
  docsUrl: string;
  videoTitle: string;
  videoDescription: string;
  sandboxLang: string;
  starterCode: Record<string, string>;
  challengePrompt: string;
  expectedOutputContains: string;
  lessonTopics: Array<{
    slug: string;
    title: string;
    summary: string;
    explanation: string;
  }>;
}

export const COURSE_CATALOG: CourseSeedBlueprint[] = [
  {
    code: 'HTML-101',
    title: 'HTML5 Foundations & Semantic Markup',
    category: 'Frontend Development',
    difficulty: 'BEGINNER',
    languageTag: 'HTML',
    durationHours: 24,
    description: 'Master HTML5 document structure, semantic tags, links, media, tables, and accessible web forms.',
    overview: 'Learn how every modern web page is structured using semantic HTML5 elements built for accessibility and SEO.',
    objectives: ['Structure valid HTML5 pages', 'Build accessible semantic landmarks', 'Create validated forms and tables'],
    prerequisites: [],
    skills: ['HTML', 'Responsive Web Design'],
    videoTitle: 'HTML5 Semantic Structure & Forms Walkthrough',
    videoDescription: 'Foundational guide to semantic markup, forms, and accessible web structure.',
    videoUrl: 'https://developer.mozilla.org/en-US/docs/Learn/HTML',
    embedUrl: 'https://www.youtube.com/embed/kUMe1FH4CHE',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTML',
    sandboxLang: 'html',
    starterCode: {
      html: '<main>\n  <h1>Welcome to SmartLMS</h1>\n  <p>Edit this HTML and run preview.</p>\n</main>',
      css: 'main { font-family: sans-serif; padding: 16px; }\nh1 { color: #2563eb; }',
      js: 'console.log("HTML lesson ready");'
    },
    challengePrompt: 'Create an `<h1>` heading and a `<button>` element inside `<main>` that displays your learning goal.',
    expectedOutputContains: '<h1>',
    lessonTopics: [
      { slug: 'html-structure', title: 'Document Structure & Elements', summary: 'Understand <!DOCTYPE html>, head metadata, headings, and paragraphs.', explanation: '# HTML5 Document Structure\n\nEvery HTML5 document starts with `<!DOCTYPE html>`, wraps content inside `<html>`, separates metadata in `<head>`, and renders visible content in `<body>`.\n\n```html\n<!DOCTYPE html>\n<html lang="en">\n  <head><title>My Page</title></head>\n  <body><h1>Hello Web</h1></body>\n</html>\n```' },
      { slug: 'semantic-landmarks', title: 'Semantic HTML & Navigation', summary: 'Use <header>, <nav>, <main>, <article>, and <footer> effectively.', explanation: '# Semantic Landmarks\n\nSemantic HTML conveys meaning to browsers and screen readers. Prefer `<header>`, `<nav>`, `<main>`, `<section>`, and `<footer>` over generic `<div>` containers.' },
      { slug: 'html-forms-media', title: 'Forms, Inputs & Accessibility', summary: 'Build accessible forms using labels, input types, and required validation.', explanation: '# Accessible Forms\n\nAlways pair every `<input>` with a `<label for="...">`, choose proper `type` attributes (`email`, `password`, `number`), and apply `required` where appropriate.' }
    ]
  },
  {
    code: 'CSS-102',
    title: 'CSS3 Styling, Flexbox & CSS Grid',
    category: 'Frontend Development',
    difficulty: 'BEGINNER',
    languageTag: 'CSS',
    durationHours: 30,
    description: 'Style modern interfaces using the CSS box model, custom properties, Flexbox, Grid, and transitions.',
    overview: 'Turn plain HTML documents into polished visual interfaces with modern CSS layout algorithms.',
    objectives: ['Master specificity & the Box Model', 'Build 1D layouts with Flexbox', 'Build 2D layouts with CSS Grid'],
    prerequisites: ['HTML-101'],
    skills: ['CSS', 'Responsive Web Design'],
    videoTitle: 'Modern CSS Flexbox & Grid Layouts',
    videoDescription: 'Visual walkthrough of CSS Flexbox alignment and responsive CSS Grid tracks.',
    videoUrl: 'https://developer.mozilla.org/en-US/docs/Learn/CSS',
    embedUrl: 'https://www.youtube.com/embed/OXGznpKZ_sA',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Web/CSS',
    sandboxLang: 'html',
    starterCode: {
      html: '<div class="card"><h2>CSS Box Model</h2><p>Styled cleanly with Flexbox.</p></div>',
      css: '.card { padding: 20px; border-radius: 12px; background: #eff6ff; border: 2px solid #3b82f6; font-family: sans-serif; }',
      js: ''
    },
    challengePrompt: 'Style `.card` with `display: flex` and custom padding and border-radius.',
    expectedOutputContains: 'display',
    lessonTopics: [
      { slug: 'css-box-model', title: 'Selectors, Specificity & Box Model', summary: 'Master margin, border, padding, content sizing, and CSS selectors.', explanation: '# CSS Box Model\n\nEvery element renders as a rectangular box composed of content, padding, border, and margin. Setting `box-sizing: border-box;` keeps width calculations predictable.' },
      { slug: 'css-flexbox', title: 'Flexbox 1D Alignment', summary: 'Align navigation bars and cards cleanly with flex-direction and justify-content.', explanation: '# CSS Flexbox\n\nUse `display: flex`, `justify-content`, `align-items`, and `gap` to distribute space cleanly across rows or columns.' },
      { slug: 'css-grid', title: 'CSS Grid 2D Dashboards', summary: 'Design responsive multi-column grids using grid-template-columns.', explanation: '# CSS Grid\n\n`grid-template-columns: repeat(auto-fit, minmax(220px, 1fr))` builds adaptive responsive grids without complex calculations.' }
    ]
  },
  {
    code: 'RWD-103',
    title: 'Responsive Web Design & Accessibility',
    category: 'Frontend Development',
    difficulty: 'BEGINNER',
    languageTag: 'CSS',
    durationHours: 24,
    description: 'Design mobile-first websites with media queries, fluid typography, and WCAG accessibility best practices.',
    overview: 'Ensure your web applications look sharp and operate smoothly across phones, tablets, and desktops.',
    objectives: ['Apply mobile-first media queries', 'Use fluid units (rem, %, vw)', 'Meet WCAG contrast and keyboard accessibility standards'],
    prerequisites: ['HTML-101', 'CSS-102'],
    skills: ['Responsive Web Design', 'UI/UX Design', 'CSS'],
    videoTitle: 'Mobile-First Responsive Web Design Guide',
    videoDescription: 'Practical breakdown of breakpoints, fluid typography, and responsive navigation.',
    videoUrl: 'https://web.dev/learn/design',
    embedUrl: 'https://www.youtube.com/embed/srvUrASNj0s',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Learn/CSS/CSS_layout/Responsive_Design',
    sandboxLang: 'html',
    starterCode: {
      html: '<section class="grid"><div class="box">Mobile</div><div class="box">Desktop</div></section>',
      css: '.grid { display: grid; gap: 12px; grid-template-columns: 1fr; }\n@media (min-width: 640px) { .grid { grid-template-columns: 1fr 1fr; } }\n.box { padding: 16px; background: #dbeafe; }',
      js: ''
    },
    challengePrompt: 'Write a `@media` query inside the CSS editor for responsive two-column cards.',
    expectedOutputContains: '@media',
    lessonTopics: [
      { slug: 'mobile-first', title: 'Mobile-First Design & Viewports', summary: 'Configure viewport meta tags and fluid relative units.', explanation: '# Mobile-First CSS\n\nStart with single-column mobile styles, then layer enhancements inside `@media (min-width: 768px)` breakpoints.' },
      { slug: 'adaptive-media', title: 'Responsive Images & Breakpoints', summary: 'Scale images and grids smoothly without horizontal overflow.', explanation: '# Adaptive Media\n\nApply `max-width: 100%; height: auto;` on images so media never overflows narrow mobile screens.' },
      { slug: 'wcag-accessibility', title: 'ARIA Labels & Contrast Standards', summary: 'Build keyboard-navigable interfaces for all users.', explanation: '# Web Accessibility\n\nUse visible `:focus-visible` outlines, descriptive `alt` text, and high text-to-background contrast ratios.' }
    ]
  },
  {
    code: 'JS-104',
    title: 'JavaScript Programming & DOM Mastery',
    category: 'Frontend Development',
    difficulty: 'BEGINNER',
    languageTag: 'JavaScript',
    durationHours: 45,
    description: 'Learn ES6+ JavaScript, functions, arrays, objects, DOM events, async/await, and Fetch API.',
    overview: 'Build interactive web logic using modern JavaScript from variables and closures to asynchronous API calls.',
    objectives: ['Write ES6+ JavaScript functions and array transforms', 'Manipulate DOM elements and events', 'Fetch REST APIs using async/await'],
    prerequisites: ['HTML-101'],
    skills: ['JavaScript', 'HTML'],
    videoTitle: 'Modern JavaScript Fundamentals & Async Programming',
    videoDescription: 'Interactive JavaScript foundations covering variables, functions, arrays, and DOM events.',
    videoUrl: 'https://javascript.info/',
    embedUrl: 'https://www.youtube.com/embed/jS4aFq5-91M',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: 'const scores = [82, 91, 76, 95];\nconst avg = scores.reduce((a, b) => a + b, 0) / scores.length;\nconsole.log("Average score:", avg);'
    },
    challengePrompt: 'Write a JavaScript function `greet(name)` and log its return value using `console.log`.',
    expectedOutputContains: 'Hello',
    lessonTopics: [
      { slug: 'js-variables-functions', title: 'Variables, Types & Arrow Functions', summary: 'Use const, let, template literals, and concise arrow functions.', explanation: '# ES6+ Variables & Functions\n\nPrefer `const` by default and `let` only when reassignment is needed. Arrow functions (`const add = (a, b) => a + b`) provide clean expression syntax.' },
      { slug: 'js-arrays-dom', title: 'Array Methods & DOM Events', summary: 'Transform collections with .map(), .filter(), and handle click events.', explanation: '# Arrays & DOM Events\n\nUse `map` to project arrays, `filter` to select matching elements, and `addEventListener` to react cleanly to user actions.' },
      { slug: 'js-async-fetch', title: 'Promises, Async/Await & Fetch', summary: 'Consume asynchronous REST endpoints cleanly with try/catch.', explanation: '# Asynchronous JavaScript\n\nMark async helpers with `async function`, `await fetch(url)`, check `res.ok`, and catch network or JSON parsing errors gracefully.' }
    ]
  },
  {
    code: 'PY-105',
    title: 'Python Programming Essentials',
    category: 'Backend & AI',
    difficulty: 'BEGINNER',
    languageTag: 'Python',
    durationHours: 40,
    description: 'Write clean Python programs covering data structures, functions, OOP classes, file handling, and modules.',
    overview: 'Build strong programming foundations in Python for web backends, automation scripts, and AI workflows.',
    objectives: ['Master Python lists, dicts, sets, and comprehensions', 'Design modular functions and classes', 'Handle exceptions and file I/O safely'],
    prerequisites: [],
    skills: ['Python', 'Django', 'Flask'],
    videoTitle: 'Python Programming Complete Fundamentals',
    videoDescription: 'Hands-on Python programming covering control flow, collections, functions, and OOP.',
    videoUrl: 'https://docs.python.org/3/tutorial/',
    embedUrl: 'https://www.youtube.com/embed/rfscVS0vtbw',
    docsUrl: 'https://docs.python.org/3/',
    sandboxLang: 'python',
    starterCode: {
      python: 'topics = ["Variables", "Functions", "Dictionaries"]\nfor i, t in enumerate(topics, 1):\n    print(f"{i}. {t}")'
    },
    challengePrompt: 'Write a Python loop that prints the squares of numbers 1 through 5.',
    expectedOutputContains: '25',
    lessonTopics: [
      { slug: 'py-syntax-control', title: 'Python Syntax, Types & Loops', summary: 'Master indentation, strings, lists, and for/while loops.', explanation: '# Python Foundations\n\nPython uses clean indentation for blocks, dynamic typing, f-strings (`f"Hello {name}"`), and concise list comprehensions (`[x * x for x in range(1, 6)]`).' },
      { slug: 'py-dicts-functions', title: 'Dictionaries & Reusable Functions', summary: 'Store key-value pairs and organize logic with type hints.', explanation: '# Dictionaries & Functions\n\nUse `dict` for O(1) key lookups and document parameters with type hints (`def total(items: list[int]) -> int:`).' },
      { slug: 'py-oop-exceptions', title: 'Object-Oriented Python & Errors', summary: 'Create classes with __init__ and handle runtime exceptions cleanly.', explanation: '# Python Classes & Exceptions\n\nDefine `class Student:` with `__init__` constructors and wrap risky I/O inside `try ... except ValueError:` blocks.' }
    ]
  },
  {
    code: 'C-106',
    title: 'C Programming & Memory Fundamentals',
    category: 'Systems Programming',
    difficulty: 'BEGINNER',
    languageTag: 'C',
    durationHours: 45,
    description: 'Understand low-level programming with C: control structures, arrays, pointers, structs, and manual memory.',
    overview: 'Build deep computer science intuition by learning how variables, pointers, stack frames, and heap memory work in C.',
    objectives: ['Write compiled C programs using standard I/O', 'Use pointers and memory addresses safely', 'Design structs and dynamic memory allocations'],
    prerequisites: [],
    skills: ['System Design'],
    videoTitle: 'C Programming Language & Pointers Explained',
    videoDescription: 'Step-by-step C programming from printf and loops to pointers and structs.',
    videoUrl: 'https://en.cppreference.com/w/c',
    embedUrl: 'https://www.youtube.com/embed/KJgsSFOSQv0',
    docsUrl: 'https://en.cppreference.com/w/c',
    sandboxLang: 'c',
    starterCode: {
      c: '#include <stdio.h>\nint main() {\n    int sum = 0;\n    for (int i = 1; i <= 5; i++) sum += i;\n    printf("Sum 1..5 = %d\\n", sum);\n    return 0;\n}'
    },
    challengePrompt: 'Write a C program that uses a pointer or loop and prints `Result: 100` using `printf`.',
    expectedOutputContains: 'Result: 100',
    lessonTopics: [
      { slug: 'c-basics', title: 'Compilation, Types & Control Flow', summary: 'Understand gcc compilation, int/float/char types, and loops.', explanation: '# C Compilation & Types\n\nC compiles directly to machine instructions via `gcc`. Every program starts in `int main(void)` and returns `0` on success.' },
      { slug: 'c-pointers', title: 'Pointers & Arrays in Memory', summary: 'Use address-of (&) and dereference (*) operators safely.', explanation: '# Pointers\n\nA pointer (`int *p = &x;`) stores the memory address of another variable. Dereferencing `*p` reads or modifies the target value.' },
      { slug: 'c-structs-memory', title: 'Structs & Dynamic Allocation', summary: 'Group fields in structs and free allocated heap blocks.', explanation: '# Structs & Heap Memory\n\nPair every `malloc(...)` call with a null-check and a matching `free(...)` call to prevent memory leaks.' }
    ]
  },
  {
    code: 'CPP-201',
    title: 'C++ Object-Oriented Programming & STL',
    category: 'Systems Programming',
    difficulty: 'INTERMEDIATE',
    languageTag: 'C++',
    durationHours: 50,
    description: 'Master modern C++ classes, templates, vectors, maps, RAII resource management, and algorithms.',
    overview: 'Combine high systems performance with clean object-oriented abstractions and the C++ Standard Template Library.',
    objectives: ['Build C++ classes and inheritance hierarchies', 'Use STL containers (vector, unordered_map, set)', 'Apply RAII and references cleanly'],
    prerequisites: ['C-106'],
    skills: ['System Design'],
    videoTitle: 'Modern C++ & STL Containers Walkthrough',
    videoDescription: 'Practical C++ guide covering classes, references, vectors, and STL algorithms.',
    videoUrl: 'https://en.cppreference.com/w/cpp',
    embedUrl: 'https://www.youtube.com/embed/vLnPwxZdW4Y',
    docsUrl: 'https://en.cppreference.com/w/cpp',
    sandboxLang: 'cpp',
    starterCode: {
      cpp: '#include <iostream>\n#include <vector>\nint main() {\n    std::vector<int> nums = {10, 20, 30};\n    int total = 0;\n    for (int n : nums) total += n;\n    std::cout << "Total: " << total << std::endl;\n    return 0;\n}'
    },
    challengePrompt: 'Use `std::vector` and `std::cout` to output the size and sum of 3 integers.',
    expectedOutputContains: 'Total',
    lessonTopics: [
      { slug: 'cpp-oop', title: 'Classes, Constructors & RAII', summary: 'Encapsulate state with access specifiers and destructors.', explanation: '# C++ OOP & RAII\n\nRAII binds resource lifetimes to object scopes so memory and handles release deterministically when objects go out of scope.' },
      { slug: 'cpp-stl', title: 'STL Vectors, Maps & Algorithms', summary: 'Store and sort collections efficiently using <vector> and <algorithm>.', explanation: '# Standard Template Library\n\n`std::vector` gives contiguous dynamic arrays, while `std::sort` and `std::unordered_map` power fast algorithms.' },
      { slug: 'cpp-templates', title: 'Templates & Smart Pointers', summary: 'Write type-safe generic code with templates and std::unique_ptr.', explanation: '# Generic C++\n\nTemplates generate type-safe code at compile time, and `std::unique_ptr` automates single-owner heap cleanup.' }
    ]
  },
  {
    code: 'JAVA-202',
    title: 'Java Programming & Enterprise OOP',
    category: 'Backend & Enterprise',
    difficulty: 'INTERMEDIATE',
    languageTag: 'Java',
    durationHours: 50,
    description: 'Master Java strong typing, interfaces, collections framework, streams, and exception handling.',
    overview: 'Learn enterprise-grade Java object-oriented engineering ready for Spring Boot and Android systems.',
    objectives: ['Apply Java OOP, interfaces, and polymorphism', 'Use ArrayList, HashMap, and Java Streams', 'Structure exception-safe modular packages'],
    prerequisites: ['CS-108'],
    skills: ['Java', 'Spring Boot'],
    videoTitle: 'Java Object-Oriented Programming & Collections',
    videoDescription: 'Comprehensive Java OOP tutorial covering classes, inheritance, and collections.',
    videoUrl: 'https://docs.oracle.com/javase/tutorial/',
    embedUrl: 'https://www.youtube.com/embed/eIrMbAQSU34',
    docsUrl: 'https://docs.oracle.com/en/java/',
    sandboxLang: 'java',
    starterCode: {
      java: 'public class Main {\n  public static void main(String[] args) {\n    String course = "Java OOP";\n    System.out.println("Running " + course);\n  }\n}'
    },
    challengePrompt: 'Write a Java `Main` class that loops 1..4 and prints `Java Ready`.',
    expectedOutputContains: 'Java',
    lessonTopics: [
      { slug: 'java-oop', title: 'Classes, Interfaces & Polymorphism', summary: 'Design clean contracts with interfaces and concrete implementations.', explanation: '# Java OOP\n\nProgram to interfaces (`List<String> items = new ArrayList<>()`) to keep modules decoupled and easy to test.' },
      { slug: 'java-collections', title: 'Java Collections & Streams', summary: 'Filter and transform lists cleanly using the Stream API.', explanation: '# Collections & Streams\n\nUse `HashMap` for fast lookups and `.stream().filter(...).toList()` for readable data pipelines.' },
      { slug: 'java-exceptions', title: 'Checked vs Unchecked Exceptions', summary: 'Handle errors reliably with try-with-resources.', explanation: '# Error Handling in Java\n\nUse `try (var reader = ...)` so streams and connections close automatically.' }
    ]
  },
  {
    code: 'PHP-203',
    title: 'PHP Server-Side Web Development',
    category: 'Backend & Enterprise',
    difficulty: 'INTERMEDIATE',
    languageTag: 'PHP',
    durationHours: 36,
    description: 'Build dynamic server-rendered pages and JSON backends using modern PHP 8+, PDO prepared statements, and forms.',
    overview: 'Understand PHP server lifecycle, arrays, PDO database security, and Laravel-ready MVC patterns.',
    objectives: ['Process POST forms safely in PHP', 'Prevent SQL injection with PDO prepared statements', 'Structure reusable PHP controllers and JSON responses'],
    prerequisites: ['HTML-101', 'SQL-107'],
    skills: ['PHP', 'Laravel', 'MySQL'],
    videoTitle: 'Modern PHP 8 & PDO Database Security',
    videoDescription: 'Practical server-side PHP tutorial focusing on forms, arrays, and secure SQL queries.',
    videoUrl: 'https://www.php.net/manual/en/',
    embedUrl: 'https://www.youtube.com/embed/OK_JCtrrv-c',
    docsUrl: 'https://www.php.net/docs.php',
    sandboxLang: 'php',
    starterCode: {
      php: '<?php\n$topics = ["Variables", "PDO", "APIs"];\necho "PHP Course Topics: " . implode(", ", $topics) . "\\n";'
    },
    challengePrompt: 'Write a PHP snippet using an associative array and `echo` to display a student status.',
    expectedOutputContains: 'PHP',
    lessonTopics: [
      { slug: 'php-syntax', title: 'PHP 8+ Syntax & Associative Arrays', summary: 'Work with strict types, associative arrays, and string interpolation.', explanation: '# PHP 8+ Basics\n\nPHP runs on the server and outputs HTML or JSON. Enable `declare(strict_types=1);` in modern codebases.' },
      { slug: 'php-pdo', title: 'PDO & SQL Injection Defense', summary: 'Always parameterize SQL queries with PDO prepare/execute.', explanation: '# Secure Database Access with PDO\n\nNever concatenate user input into SQL strings. Use `$stmt = $pdo->prepare("SELECT * FROM users WHERE email = ?"); $stmt->execute([$email]);`.' },
      { slug: 'php-api', title: 'REST JSON Endpoints & Sessions', summary: 'Return JSON headers and validate HTTP methods.', explanation: '# PHP JSON APIs\n\nSet `header("Content-Type: application/json")` and use `json_encode($payload)` for clean REST payloads.' }
    ]
  },
  {
    code: 'SQL-107',
    title: 'SQL & Relational Database Management',
    category: 'Databases',
    difficulty: 'BEGINNER',
    languageTag: 'SQL',
    durationHours: 36,
    description: 'Design normalized PostgreSQL/MySQL tables, write JOINs, aggregations, constraints, and B-tree indexes.',
    overview: 'Master relational database architecture and SQL querying required for backend and data engineering.',
    objectives: ['Normalize schemas to 3NF with foreign keys', 'Write INNER/LEFT JOIN and GROUP BY analytics queries', 'Optimize slow queries using indexes'],
    prerequisites: [],
    skills: ['PostgreSQL', 'MySQL', 'SQLite', 'MongoDB'],
    videoTitle: 'SQL Relational Queries & Database Normalization',
    videoDescription: 'Complete visual guide to SELECT, JOIN, GROUP BY, primary keys, and indexes.',
    videoUrl: 'https://www.postgresql.org/docs/current/tutorial.html',
    embedUrl: 'https://www.youtube.com/embed/HXV3zeQKqGY',
    docsUrl: 'https://www.postgresql.org/docs/',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: '// Simulated SQL SELECT + GROUP BY in JS\nconst enrollments = [{ course: "HTML", score: 90 }, { course: "HTML", score: 80 }, { course: "SQL", score: 95 }];\nconst summary = enrollments.reduce((acc, r) => { acc[r.course] = (acc[r.course] || 0) + 1; return acc; }, {});\nconsole.log("Course counts:", JSON.stringify(summary));'
    },
    challengePrompt: 'Filter and log only enrollment rows where `score >= 90`.',
    expectedOutputContains: '90',
    lessonTopics: [
      { slug: 'sql-select-where', title: 'SELECT, WHERE & Aggregations', summary: 'Query rows with filters, ORDER BY, COUNT, and GROUP BY.', explanation: '# Core SQL Queries\n\nUse `SELECT col1, COUNT(*) FROM table WHERE active = true GROUP BY col1 ORDER BY COUNT(*) DESC;` to summarize records.' },
      { slug: 'sql-joins-fk', title: 'Primary Keys, Foreign Keys & JOINs', summary: 'Connect normalized tables cleanly with INNER and LEFT JOIN.', explanation: '# Relational JOINs\n\nForeign keys guarantee referential integrity across tables, while `LEFT JOIN` preserves unmatched parent rows.' },
      { slug: 'sql-indexes', title: 'Indexing & Query Performance', summary: 'Speed up lookups using B-tree indexes and EXPLAIN plans.', explanation: '# Database Indexing\n\nAdd indexes on high-cardinality filter and foreign-key columns (`CREATE INDEX idx_student_course ON enrollments(student_id, course_id);`).' }
    ]
  },
  {
    code: 'REACT-204',
    title: 'React.js Modern Frontend Engineering',
    category: 'Frontend Development',
    difficulty: 'INTERMEDIATE',
    languageTag: 'JavaScript',
    durationHours: 48,
    description: 'Build scalable single-page interfaces with React components, hooks, state management, and API integration.',
    overview: 'Master component composition, state hooks, side-effects, and clean UI patterns in React.',
    objectives: ['Build reusable functional components', 'Manage state & side effects via useState/useEffect', 'Connect React UIs to REST APIs safely'],
    prerequisites: ['HTML-101', 'CSS-102', 'JS-104'],
    skills: ['React.js', 'Next.js', 'TypeScript', 'JavaScript'],
    videoTitle: 'React Components, Hooks & State Management',
    videoDescription: 'Practical React engineering walkthrough covering JSX, props, useState, and useEffect.',
    videoUrl: 'https://react.dev/learn',
    embedUrl: 'https://www.youtube.com/embed/bMknfKXIFA8',
    docsUrl: 'https://react.dev/reference/react',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: '// Pure state transition helper like a React reducer\nfunction reducer(state, action) {\n  if (action.type === "INCREMENT") return { count: state.count + 1 };\n  return state;\n}\nconsole.log(JSON.stringify(reducer({ count: 1 }, { type: "INCREMENT" })));'
    },
    challengePrompt: 'Add a `RESET` action branch returning `{ count: 0 }` and log its result.',
    expectedOutputContains: '0',
    lessonTopics: [
      { slug: 'react-components', title: 'JSX, Components & Immutable Props', summary: 'Break UIs into focused, composable React components.', explanation: '# React Components\n\nComponents accept read-only `props` and return declarative JSX describing UI for the current state.' },
      { slug: 'react-hooks', title: 'useState & useEffect Hooks', summary: 'Handle interactive local state and synchronize with external APIs.', explanation: '# React Hooks\n\n`useState` triggers re-renders on updates (`setItems(prev => [...prev, item])`), while `useEffect` synchronizes external side effects.' },
      { slug: 'react-patterns', title: 'Forms, Loading States & Routing', summary: 'Handle loading, error, and optimistic UI states gracefully.', explanation: '# Production React Patterns\n\nAlways render explicit loading indicators, field validation errors, and clean empty states.' }
    ]
  },
  {
    code: 'NODE-205',
    title: 'Node.js & Express REST API Architecture',
    category: 'Backend & Enterprise',
    difficulty: 'INTERMEDIATE',
    languageTag: 'JavaScript',
    durationHours: 48,
    description: 'Create secure Node.js + Express APIs with middleware, Zod validation, JWT authentication, and Prisma ORM.',
    overview: 'Architect fast, secure backend services capable of serving multiple frontend portals reliably.',
    objectives: ['Build modular Express routers and middleware', 'Authenticate JWT tokens and enforce RBAC', 'Validate request payloads with Zod'],
    prerequisites: ['JS-104', 'SQL-107'],
    skills: ['Node.js', 'Express.js', 'REST API Development', 'TypeScript'],
    videoTitle: 'Node.js & Express REST API Security & Architecture',
    videoDescription: 'Walkthrough of Express routing, middleware pipelines, validation, and JWT authentication.',
    videoUrl: 'https://nodejs.org/en/learn',
    embedUrl: 'https://www.youtube.com/embed/Oe421EPjeBE',
    docsUrl: 'https://expressjs.com/',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: 'const payload = { email: "student@student.dev", role: "STUDENT" };\nconst valid = /^[a-z0-9._-]+@student\\.dev$/.test(payload.email);\nconsole.log("Valid student email:", valid);'
    },
    challengePrompt: 'Validate whether `"trainer@trainer.dev"` matches the `@trainer.dev` pattern and log `true`.',
    expectedOutputContains: 'true',
    lessonTopics: [
      { slug: 'node-express-routing', title: 'Express Routers & Middleware', summary: 'Compose logging, auth, and validation middleware cleanly.', explanation: '# Express Middleware\n\nEvery middleware `(req, res, next)` inspects or transforms requests before invoking `next()` or returning an HTTP status code.' },
      { slug: 'node-jwt-rbac', title: 'JWT Authentication & RBAC Guards', summary: 'Protect routes on the server using verified DB roles.', explanation: '# Server-Side RBAC\n\nVerify JWT signatures on every request and re-check the user role and permissions from PostgreSQL.' },
      { slug: 'node-validation', title: 'Zod Input Validation & Error Handling', summary: 'Prevent malformed inputs and database leaks with centralized error handlers.', explanation: '# Input Validation\n\nParse and sanitize request bodies with Zod before any database write.' }
    ]
  },
  {
    code: 'WEB-206',
    title: 'Full-Stack Web Development Capstone',
    category: 'Web Development',
    difficulty: 'INTERMEDIATE',
    languageTag: 'TypeScript',
    durationHours: 60,
    description: 'Integrate frontend Next.js interfaces with REST APIs, PostgreSQL databases, CORS security, and deployments.',
    overview: 'Connect frontend UI, backend API business logic, authentication, and database storage end to end.',
    objectives: ['Connect React/Next.js frontends to Express APIs', 'Design end-to-end authentication & role separation', 'Deploy and monitor production web apps'],
    prerequisites: ['REACT-204', 'NODE-205'],
    skills: ['Next.js', 'React.js', 'Node.js', 'PostgreSQL', 'Docker'],
    videoTitle: 'Full-Stack Architecture & API Integration',
    videoDescription: 'Connecting frontend apps, REST APIs, authentication, and PostgreSQL in production.',
    videoUrl: 'https://nextjs.org/docs',
    embedUrl: 'https://www.youtube.com/embed/bMknfKXIFA8',
    docsUrl: 'https://nextjs.org/docs',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: 'const stack = { frontend: "Next.js", backend: "Express", db: "PostgreSQL" };\nconsole.log(`${stack.frontend} -> ${stack.backend} -> ${stack.db}`);'
    },
    challengePrompt: 'Print a formatted JSON summary of a 3-tier architecture object.',
    expectedOutputContains: 'PostgreSQL',
    lessonTopics: [
      { slug: 'fullstack-architecture', title: 'Three-Tier Architecture & CORS', summary: 'Isolate frontends and centralize API logic securely.', explanation: '# 3-Tier Architecture\n\nKeep business rules and authorization on the backend API while configuring strict origin allowlists in CORS.' },
      { slug: 'fullstack-state', title: 'API Clients & Token Management', summary: 'Handle authenticated fetches, loading states, and errors cleanly.', explanation: '# Resilient API Clients\n\nCentralize token attachment and HTTP error parsing in a shared frontend API wrapper.' },
      { slug: 'fullstack-deploy', title: 'Production Builds & Health Checks', summary: 'Optimize bundle size, env variables, and database migrations.', explanation: '# Deployment Readiness\n\nSeparate `.env` secrets from source control, run typechecks + builds, and verify `/api/health`.' }
    ]
  },
  {
    code: 'DSA-207',
    title: 'Data Structures & Algorithms',
    category: 'Computer Science',
    difficulty: 'INTERMEDIATE',
    languageTag: 'Python',
    durationHours: 55,
    description: 'Master Big-O complexity, arrays, linked lists, stacks, queues, trees, graphs, sorting, and dynamic programming.',
    overview: 'Sharpen algorithmic problem-solving skills for technical interviews and high-performance software.',
    objectives: ['Analyze time and space complexity with Big-O', 'Implement stacks, queues, hash maps, and binary trees', 'Apply binary search, BFS/DFS, and recursion'],
    prerequisites: ['PY-105'],
    skills: ['Python', 'System Design'],
    videoTitle: 'Data Structures & Algorithms Masterclass',
    videoDescription: 'Visual explanation of Big-O, hash tables, trees, graphs, and sorting.',
    videoUrl: 'https://visualgo.net/',
    embedUrl: 'https://www.youtube.com/embed/8hly31xKli0',
    docsUrl: 'https://docs.python.org/3/library/collections.html',
    sandboxLang: 'python',
    starterCode: {
      python: 'def binary_search(arr, target):\n    lo, hi = 0, len(arr) - 1\n    while lo <= hi:\n        mid = (lo + hi) // 2\n        if arr[mid] == target: return mid\n        if arr[mid] < target: lo = mid + 1\n        else: hi = mid - 1\n    return -1\n\nprint("Index of 14:", binary_search([2, 5, 8, 14, 21, 34], 14))'
    },
    challengePrompt: 'Implement or modify `binary_search` to find target `21` and print its index.',
    expectedOutputContains: '4',
    lessonTopics: [
      { slug: 'dsa-bigo', title: 'Big-O Complexity & Hash Maps', summary: 'Compare O(1), O(log n), O(n), and O(n^2) growth rates.', explanation: '# Big-O Complexity\n\nChoosing a hash map reduces lookups from `O(n)` linear scan to `O(1)` average time.' },
      { slug: 'dsa-trees-graphs', title: 'Stacks, Queues, Trees & Graphs', summary: 'Traverse hierarchical and networked data with BFS and DFS.', explanation: '# BFS & DFS\n\nBFS uses a queue (`collections.deque`) for shortest-path level traversal, while DFS uses recursion or a stack.' },
      { slug: 'dsa-dp', title: 'Recursion & Dynamic Programming', summary: 'Cache overlapping subproblems using memoization.', explanation: '# Dynamic Programming\n\nIdentify overlapping subproblems and store computed answers in a table or dictionary to avoid exponential recomputation.' }
    ]
  },
  {
    code: 'CS-108',
    title: 'Computer Science Fundamentals',
    category: 'Computer Science',
    difficulty: 'BEGINNER',
    languageTag: 'Python',
    durationHours: 32,
    description: 'Explore binary representation, CPU & memory, operating systems, networking protocols (HTTP/TCP/DNS), and Git.',
    overview: 'Build essential foundational knowledge of how computers, operating systems, networks, and software toolchains work.',
    objectives: ['Understand binary/hex, memory, and CPU execution', 'Trace HTTP, DNS, and TCP/IP requests', 'Collaborate safely with Git & GitHub'],
    prerequisites: [],
    skills: ['Git and GitHub', 'System Design'],
    videoTitle: 'CS50 / Computer Science Foundations Overview',
    videoDescription: 'Clear introduction to binary, operating systems, networking, and version control.',
    videoUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP',
    embedUrl: 'https://www.youtube.com/embed/zOjov-2OZ0E',
    docsUrl: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Overview',
    sandboxLang: 'python',
    starterCode: {
      python: 'num = 42\nprint("Decimal:", num, "Binary:", bin(num), "Hex:", hex(num))'
    },
    challengePrompt: 'Print the binary representation of decimal number `255` using Python.',
    expectedOutputContains: '0b11111111',
    lessonTopics: [
      { slug: 'cs-binary-memory', title: 'Binary, Hex & Computer Memory', summary: 'Convert decimal, binary, and hex values and understand RAM.', explanation: '# Number Systems\n\nComputers represent all instructions and data in binary (`0` and `1`), commonly grouped into 8-bit bytes and hexadecimal.' },
      { slug: 'cs-networking', title: 'How the Internet & HTTP Work', summary: 'Trace DNS resolution, TCP handshakes, TLS encryption, and HTTP methods.', explanation: '# HTTP & Networking\n\nEvery web request resolves domain names via DNS, establishes a TCP + TLS encrypted socket, and exchanges HTTP status codes (200, 401, 403, 404).' },
      { slug: 'cs-git', title: 'Git Version Control & Branching', summary: 'Track changes safely using commits, branches, and pull requests.', explanation: '# Git Workflows\n\nNever commit secrets (`.env`). Work on feature branches and write clear commit messages.' }
    ]
  },
  {
    code: 'SEC-208',
    title: 'Cybersecurity Principles & Web Defense',
    category: 'Cybersecurity',
    difficulty: 'INTERMEDIATE',
    languageTag: 'Python',
    durationHours: 42,
    description: 'Defend applications against OWASP Top 10 threats, SQL injection, XSS, CSRF, weak auth, and privilege escalation.',
    overview: 'Learn practical defensive security engineering for APIs, databases, authentication, and web frontends.',
    objectives: ['Mitigate SQL injection, XSS, and CSRF', 'Implement secure password hashing and JWT RBAC', 'Design audit logs and rate limiting'],
    prerequisites: ['CS-108'],
    skills: ['Cybersecurity', 'Software Testing'],
    videoTitle: 'OWASP Top 10 Web Application Security Fundamentals',
    videoDescription: 'Practical breakdown of injection prevention, XSS defenses, and access control.',
    videoUrl: 'https://owasp.org/www-project-top-ten/',
    embedUrl: 'https://www.youtube.com/embed/inWWhr5tnEA',
    docsUrl: 'https://owasp.org/www-project-top-ten/',
    sandboxLang: 'python',
    starterCode: {
      python: 'import hashlib\nsecret_token = "reset-token-123"\ndigest = hashlib.sha256(secret_token.encode()).hexdigest()\nprint("SHA-256 Token Hash:", digest[:16])'
    },
    challengePrompt: 'Write Python code using `hashlib.sha256` to hash a sample string and print its hex digest length (`64`).',
    expectedOutputContains: '64',
    lessonTopics: [
      { slug: 'sec-owasp', title: 'Injection & XSS Prevention', summary: 'Eliminate SQL injection and cross-site scripting cleanly.', explanation: '# Injection & XSS Defense\n\nUse parameterized ORM queries instead of string SQL concatenation, escape untrusted HTML, and apply security headers via Helmet.' },
      { slug: 'sec-auth', title: 'Password Hashing & Access Control', summary: 'Enforce bcrypt/Argon2id hashing and backend RBAC checks.', explanation: '# Defense in Depth\n\nNever trust UI-only restrictions; enforce authentication, role checks, and ownership validation in backend middleware.' },
      { slug: 'sec-auditing', title: 'Rate Limiting & Security Audit Logs', summary: 'Throttle brute-force attempts and log administrative actions.', explanation: '# Auditing & Monitoring\n\nLog sensitive actions (login failures, role updates, certificate approvals) with actor IDs and timestamps.' }
    ]
  },
  {
    code: 'AI-301',
    title: 'Artificial Intelligence & RAG Agents',
    category: 'AI & Data',
    difficulty: 'ADVANCED',
    languageTag: 'Python',
    durationHours: 48,
    description: 'Build AI applications using embeddings, cosine similarity, Retrieval-Augmented Generation (RAG), and prompt safety.',
    overview: 'Understand LLM architecture, vector similarity search, hybrid external tools, and grounded citations.',
    objectives: ['Chunk documents and generate vector embeddings', 'Compute cosine similarity for retrieval', 'Design hybrid AI agents with verifiable citations'],
    prerequisites: ['PY-105', 'DSA-207'],
    skills: ['Python', 'REST API Development'],
    videoTitle: 'Embeddings & Retrieval-Augmented Generation (RAG)',
    videoDescription: 'How vector search, chunking, and LLMs combine for accurate grounded AI assistants.',
    videoUrl: 'https://platform.openai.com/docs/guides/embeddings',
    embedUrl: 'https://www.youtube.com/embed/T-D1OfcDW1M',
    docsUrl: 'https://ai.google.dev/gemini-api/docs',
    sandboxLang: 'python',
    starterCode: {
      python: 'import math\ndef cosine(a, b):\n    dot = sum(x*y for x, y in zip(a, b))\n    return dot / (math.sqrt(sum(x*x for x in a)) * math.sqrt(sum(y*y for y in b)))\n\nprint("Cosine similarity:", round(cosine([1, 2, 0], [1, 2, 0]), 2))'
    },
    challengePrompt: 'Compute the cosine similarity between `[1, 0, 1]` and `[0, 1, 0]` and print `0.0`.',
    expectedOutputContains: '0.0',
    lessonTopics: [
      { slug: 'ai-embeddings', title: 'Text Chunking & Vector Embeddings', summary: 'Represent document meaning in numerical vector spaces.', explanation: '# Vector Embeddings\n\nSplit documents into semantic chunks, generate vector embeddings, and retrieve top-k matches using cosine similarity.' },
      { slug: 'ai-rag-agents', title: 'Hybrid RAG & External Tool Use', summary: 'Combine private course context with external verified web search.', explanation: '# Hybrid AI Agents\n\nDistinguish private retrieved context from general knowledge and cite external URLs cleanly.' },
      { slug: 'ai-safety', title: 'Grounding & Uncertainty Handling', summary: 'Prevent hallucinations with explicit source attribution.', explanation: '# Responsible AI Tutoring\n\nInstruct tutors to acknowledge uncertainty rather than inventing facts and provide hints rather than spoiling exercises.' }
    ]
  },
  {
    code: 'ML-302',
    title: 'Machine Learning & Predictive Modeling',
    category: 'AI & Data',
    difficulty: 'ADVANCED',
    languageTag: 'Python',
    durationHours: 52,
    description: 'Learn supervised and unsupervised ML: linear regression, classification, train/test splits, and evaluation metrics.',
    overview: 'Build intuition and working mathematical models for prediction, classification, and validation.',
    objectives: ['Split training, validation, and test datasets properly', 'Implement linear regression and gradient descent logic', 'Evaluate precision, recall, F1, and RMSE'],
    prerequisites: ['PY-105', 'SQL-107'],
    skills: ['Python'],
    videoTitle: 'Machine Learning Supervised Learning Fundamentals',
    videoDescription: 'Clear introduction to features, regression, classification, overfitting, and evaluation.',
    videoUrl: 'https://scikit-learn.org/stable/user_guide.html',
    embedUrl: 'https://www.youtube.com/embed/NWONeJKn6kc',
    docsUrl: 'https://scikit-learn.org/stable/',
    sandboxLang: 'python',
    starterCode: {
      python: '# Simple linear model prediction y = w*x + b\nw, b = 2.5, 10\nfor x in [2, 4, 6]:\n    print(f"x={x} -> y_hat={w*x + b}")'
    },
    challengePrompt: 'Compute Mean Absolute Error (MAE) in Python for predictions `[10, 20]` vs actual `[12, 18]` and print `2.0`.',
    expectedOutputContains: '2.0',
    lessonTopics: [
      { slug: 'ml-regression', title: 'Supervised Learning & Linear Models', summary: 'Understand features, labels, loss functions, and gradient descent.', explanation: '# Linear Regression\n\nModels learn weights minimizing Mean Squared Error across training samples.' },
      { slug: 'ml-classification', title: 'Classification & Overfitting Prevention', summary: 'Avoid overfitting with train/test splits and regularization.', explanation: '# Generalization\n\nNever evaluate model accuracy on training rows; hold out a clean validation/test split.' },
      { slug: 'ml-metrics', title: 'Precision, Recall & Confusion Matrices', summary: 'Measure real model quality beyond raw accuracy.', explanation: '# Evaluation Metrics\n\nOn imbalanced datasets, inspect precision, recall, and F1-score instead of accuracy alone.' }
    ]
  },
  {
    code: 'SWE-303',
    title: 'Software Engineering, Architecture & Testing',
    category: 'Software Engineering',
    difficulty: 'ADVANCED',
    languageTag: 'TypeScript',
    durationHours: 45,
    description: 'Apply clean architecture, SOLID principles, automated unit/integration testing, CI/CD, and system design.',
    overview: 'Deliver maintainable, fault-tolerant production software using disciplined engineering workflows.',
    objectives: ['Apply modularity and SOLID design principles', 'Write automated unit & RBAC integration tests', 'Design CI/CD build and migration pipelines'],
    prerequisites: ['WEB-206'],
    skills: ['Software Testing', 'System Design', 'Docker', 'DevOps'],
    videoTitle: 'Clean Software Architecture & Automated Testing',
    videoDescription: 'Designing testable modular systems, automated verification suites, and CI pipelines.',
    videoUrl: 'https://martinfowler.com/architecture/',
    embedUrl: 'https://www.youtube.com/embed/q1qKv5TBaOA',
    docsUrl: 'https://nodejs.org/api/test.html',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: 'const assert = (cond, msg) => { if (!cond) throw new Error(msg); };\nconst calcPct = (done, total) => total === 0 ? 0 : Math.round((done / total) * 100);\nassert(calcPct(3, 4) === 75, "Expected 75");\nconsole.log("All assertions passed!");'
    },
    challengePrompt: 'Write an assertion helper testing an edge case (`calcPct(0, 0) === 0`) and log `Passed`.',
    expectedOutputContains: 'Passed',
    lessonTopics: [
      { slug: 'swe-clean-code', title: 'Modular Architecture & SOLID', summary: 'Separate domain logic, transport routes, and persistence cleanly.', explanation: '# Clean Architecture\n\nKeep functions small and single-purpose, isolate business rules from HTTP controllers, and avoid duplicating logic.' },
      { slug: 'swe-testing', title: 'Unit, Integration & Security Testing', summary: 'Verify critical auth, grading, and edge-case behaviors automatically.', explanation: '# Automated Testing\n\nTest RBAC boundaries, boundary times (like 15:00 vs 15:01 grace windows), and error handling paths.' },
      { slug: 'swe-cicd', title: 'Docker, CI/CD & Database Migrations', summary: 'Automate typecheck, test, build, and zero-downtime migrations.', explanation: '# CI/CD Pipelines\n\nRun `tsc --noEmit`, automated tests, and production builds on every pull request.' }
    ]
  },
  {
    code: 'MOB-209',
    title: 'Mobile Application Development',
    category: 'Mobile Development',
    difficulty: 'INTERMEDIATE',
    languageTag: 'JavaScript',
    durationHours: 45,
    description: 'Build cross-platform mobile apps with React Native, responsive touch UIs, camera APIs, and offline sync.',
    overview: 'Apply React and JavaScript knowledge to ship responsive iOS and Android mobile experiences.',
    objectives: ['Structure mobile navigation stacks and touch layouts', 'Integrate device camera & QR scanning permissions', 'Persist local mobile state and call REST APIs'],
    prerequisites: ['REACT-204'],
    skills: ['React.js', 'UI/UX Design', 'REST API Development'],
    videoTitle: 'Cross-Platform Mobile Apps with React Native',
    videoDescription: 'Mobile layouts, navigation stacks, device permissions, and API synchronization.',
    videoUrl: 'https://reactnative.dev/docs/getting-started',
    embedUrl: 'https://www.youtube.com/embed/0-S5a0eXPoc',
    docsUrl: 'https://reactnative.dev/docs/getting-started',
    sandboxLang: 'javascript',
    starterCode: {
      javascript: 'const screen = { route: "CourseDetail", platform: "iOS/Android" };\nconsole.log(`Active Mobile Screen: ${screen.route} (${screen.platform})`);'
    },
    challengePrompt: 'Simulate a mobile navigation stack array with push/pop and log the current active route.',
    expectedOutputContains: 'Mobile',
    lessonTopics: [
      { slug: 'mob-ui', title: 'Mobile Components & Touch Ergonomics', summary: 'Design responsive Flexbox screens and accessible tap targets.', explanation: '# Mobile-First Components\n\nKeep primary touch actions within thumb reach and test across compact 360px viewports.' },
      { slug: 'mob-permissions', title: 'Device Permissions & Camera Integration', summary: 'Request camera permissions safely with graceful fallbacks.', explanation: '# Hardware Permissions\n\nAlways handle camera denial gracefully and offer a validated manual fallback.' },
      { slug: 'mob-sync', title: 'Offline Storage & API Synchronization', summary: 'Persist preferences locally while syncing securely with REST endpoints.', explanation: '# Mobile Data Sync\n\nCache preferences locally and re-validate tokens securely against your backend.' }
    ]
  }
];

export interface LearningPathBlueprint {
  slug: string;
  title: string;
  description: string;
  difficulty: SeedDifficulty;
  iconName: string;
  courseCodes: string[];
}

export const LEARNING_PATHS: LearningPathBlueprint[] = [
  {
    slug: 'frontend-web-developer',
    title: 'Frontend Web Developer',
    description: 'Master HTML5, CSS3, Responsive Web Design, JavaScript, and modern React.js UI engineering.',
    difficulty: 'BEGINNER',
    iconName: 'Layout',
    courseCodes: ['HTML-101', 'CSS-102', 'RWD-103', 'JS-104', 'REACT-204']
  },
  {
    slug: 'backend-web-developer',
    title: 'Backend Web Developer',
    description: 'Design fast APIs, databases, and secure server architectures with Node.js, SQL, PHP, and Cybersecurity.',
    difficulty: 'INTERMEDIATE',
    iconName: 'Server',
    courseCodes: ['JS-104', 'SQL-107', 'NODE-205', 'PHP-203', 'SEC-208']
  },
  {
    slug: 'full-stack-developer',
    title: 'Full-Stack Developer',
    description: 'Complete end-to-end training from frontend React interfaces to Node.js APIs and PostgreSQL deployment.',
    difficulty: 'INTERMEDIATE',
    iconName: 'Layers',
    courseCodes: ['HTML-101', 'CSS-102', 'JS-104', 'SQL-107', 'REACT-204', 'NODE-205', 'WEB-206']
  },
  {
    slug: 'python-developer',
    title: 'Python Developer',
    description: 'Learn Python from scratch through SQL databases, algorithms, and modern AI RAG agents.',
    difficulty: 'BEGINNER',
    iconName: 'Terminal',
    courseCodes: ['CS-108', 'PY-105', 'SQL-107', 'DSA-207', 'AI-301']
  },
  {
    slug: 'data-analyst',
    title: 'Data Analyst',
    description: 'Analyze datasets with Python and SQL, build predictive ML models, and apply AI workflows.',
    difficulty: 'INTERMEDIATE',
    iconName: 'BarChart3',
    courseCodes: ['PY-105', 'SQL-107', 'ML-302', 'AI-301']
  },
  {
    slug: 'software-engineer',
    title: 'Software Engineer',
    description: 'Deep computer science path spanning C, C++, Java, Data Structures & Algorithms, and Software Engineering.',
    difficulty: 'ADVANCED',
    iconName: 'Cpu',
    courseCodes: ['CS-108', 'C-106', 'CPP-201', 'JAVA-202', 'DSA-207', 'SWE-303']
  },
  {
    slug: 'database-developer',
    title: 'Database Developer',
    description: 'Specialize in relational normalization, PostgreSQL/MySQL tuning, backend APIs, and scalable architecture.',
    difficulty: 'INTERMEDIATE',
    iconName: 'Database',
    courseCodes: ['CS-108', 'SQL-107', 'NODE-205', 'SWE-303']
  },
  {
    slug: 'cybersecurity-beginner',
    title: 'Cybersecurity Beginner',
    description: 'Build strong networking, Python, SQL, and OWASP application defense foundations.',
    difficulty: 'BEGINNER',
    iconName: 'Shield',
    courseCodes: ['CS-108', 'PY-105', 'SQL-107', 'SEC-208']
  }
];

export const ACHIEVEMENTS = [
  { code: 'FIRST_LESSON', title: 'First Step', description: 'Completed your first interactive lesson', badgeColor: '#2563EB' },
  { code: 'CODE_BUILDER', title: 'Code Builder', description: 'Passed an interactive coding playground challenge', badgeColor: '#059669' },
  { code: 'QUIZ_MASTER', title: 'Quiz Achiever', description: 'Passed a lesson quiz with 80% or higher', badgeColor: '#D97706' },
  { code: 'COURSE_GRADUATE', title: 'Course Graduate', description: 'Completed a course and earned an official certificate', badgeColor: '#7C3AED' },
  { code: 'PATH_FINISHER', title: 'Path Finisher', description: 'Completed all courses in a structured Learning Path', badgeColor: '#DC2626' }
];
