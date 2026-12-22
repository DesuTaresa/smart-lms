import { CourseSeedBlueprint } from './curriculum-catalog';
import { LessonCodeWalkthrough, LessonStructuredContent } from './lesson-types';

interface CourseDomainPack {
  background: string;
  terminology: Array<{ term: string; definition: string }>;
  realWorldApps: string[];
  commonMistakes: Array<{ mistake: string; fix: string }>;
  bestPractices: string[];
  codeExamples: LessonCodeWalkthrough[];
}

const DOMAIN_PACKS: Record<string, CourseDomainPack> = {
  'HTML-101': {
    background:
      'HTML (HyperText Markup Language) was invented by Tim Berners-Lee as the structural backbone of the World Wide Web. Browsers parse HTML text into the Document Object Model (DOM), a tree that CSS styles and JavaScript makes interactive. HTML5 modernized the language with semantic landmarks, native form validation, and multimedia elements.',
    terminology: [
      { term: 'Semantic Element', definition: 'An HTML tag whose name clearly describes its meaning and role to browsers, search engines, and screen readers (e.g., <nav>, <article>, <footer>).' },
      { term: 'DOM Tree', definition: 'The in-memory hierarchical node representation browsers construct when parsing an HTML document.' },
      { term: 'Attribute', definition: 'A name-value pair placed inside an opening tag that modifies behavior or supplies metadata (e.g., href, alt, required, for).' },
      { term: 'Accessibility (a11y)', definition: 'Designing markup so people using screen readers, keyboards, or assistive devices can navigate and interact effectively.' }
    ],
    realWorldApps: [
      'Accessible government, banking, and university web portals compliant with WCAG screen readers',
      'SEO-optimized documentation sites, newsrooms, and e-commerce product pages',
      'Accessible multi-step registration, enrollment, and checkout forms with native validation'
    ],
    commonMistakes: [
      { mistake: 'Using nested <div> tags instead of <header>, <nav>, <main>, and <footer>.', fix: 'Choose the most specific semantic landmark so keyboard and assistive users can jump between page regions.' },
      { mistake: 'Omitting <label for="..."> or leaving <img> alt attributes blank on meaningful images.', fix: 'Always bind every input to a matching <label for="id"> and write concise descriptive alt text.' },
      { mistake: 'Skipping heading levels (jumping directly from <h1> to <h4>).', fix: 'Maintain a logical heading hierarchy (one <h1> per page, followed by <h2>, then <h3>).' }
    ],
    bestPractices: [
      'Begin every file with <!DOCTYPE html> and specify <html lang="en"> (or your document language code).',
      'Use proper input types (email, tel, number, date, password) for native mobile keyboards and validation.',
      'Separate structure (HTML) strictly from presentation (CSS) and interactivity (JavaScript).'
    ],
    codeExamples: [
      {
        title: 'Semantic Page Skeleton with Accessible Landmarks',
        language: 'html',
        code: `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>Student Portfolio</title>\n</head>\n<body>\n  <header><nav><a href="#projects">Projects</a></nav></header>\n  <main>\n    <section id="projects">\n      <h1>Featured Work</h1>\n      <article><h2>SmartLMS Portal</h2><p>Accessible HTML5 layout.</p></article>\n    </section>\n  </main>\n  <footer><p>&copy; 2026 SmartLMS Learner</p></footer>\n</body>\n</html>`,
        lineByLine: [
          { lines: '1-2', explanation: 'Declares HTML5 standards mode and sets document language to English for screen readers.' },
          { lines: '4-5', explanation: 'Sets UTF-8 encoding (supporting Afaan Oromo & Amharic Unicode) and responsive mobile viewport scaling.' },
          { lines: '9', explanation: 'Groups top site branding and primary navigation inside semantic <header> and <nav> landmarks.' },
          { lines: '10-15', explanation: 'Marks the unique core content in <main>, organizes a topic inside <section>, and wraps a standalone card in <article>.' },
          { lines: '16', explanation: 'Provides closing attribution/links inside a semantic <footer> landmark.' }
        ]
      }
    ]
  },
  'CSS-102': {
    background:
      'CSS (Cascading Style Sheets) decouples visual design from HTML structure. The browser resolves conflicting rules using the Cascade, Specificity, and Source Order, then computes layout boxes via the Box Model, Flexbox (one-dimensional), and CSS Grid (two-dimensional).',
    terminology: [
      { term: 'Box Model', definition: 'Every rendered HTML element is a rectangular box composed of content, padding, border, and margin.' },
      { term: 'Specificity', definition: 'A weight score deciding which selector wins when multiple rules target the same element (inline > ID > class > element).' },
      { term: 'Flexbox', definition: 'A 1D layout module distributing items cleanly along a single main axis (row or column) and cross axis.' },
      { term: 'CSS Grid', definition: 'A 2D layout module aligning elements simultaneously across explicit or responsive rows and columns.' }
    ],
    realWorldApps: [
      'Design systems powered by CSS custom properties (:root tokens) for light and dark themes',
      'Adaptive SaaS pricing pages, card galleries, and multi-panel analytics dashboards',
      'Crisp, accessible navigation bars and sticky action headers without JavaScript layout hacks'
    ],
    commonMistakes: [
      { mistake: 'Forgetting box-sizing: border-box, causing padding to widen boxes past 100%.', fix: 'Add *, *::before, *::after { box-sizing: border-box; } at the top of your stylesheet.' },
      { mistake: 'Using overly specific ID selectors or !important to override earlier styles.', fix: 'Style with low-specificity reusable classes and clean CSS custom properties.' },
      { mistake: 'Fighting Flexbox to simulate a 2D matrix layout.', fix: 'Use Flexbox for single-axis bars/rows and CSS Grid for full 2D dashboards and card grids.' }
    ],
    bestPractices: [
      'Store colors, spacing, radii, and font scales inside :root custom properties.',
      'Use gap instead of uneven margins between sibling flex or grid items.',
      'Provide clear :hover and :focus-visible visual feedback on all interactive elements.'
    ],
    codeExamples: [
      {
        title: 'Design Tokens + Adaptive CSS Grid + Flexbox Header',
        language: 'css',
        code: `:root {\n  --brand: #2563eb;\n  --surface: #f8fafc;\n}\n*, *::before, *::after { box-sizing: border-box; }\n.topbar {\n  display: flex;\n  justify-content: space-between;\n  align-items: center;\n  gap: 1rem;\n}\n.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));\n  gap: 1rem;\n}`,
        lineByLine: [
          { lines: '1-4', explanation: 'Defines reusable color variables on :root so theme updates happen in one place.' },
          { lines: '5', explanation: 'Keeps padding and border included inside declared element widths and heights.' },
          { lines: '6-11', explanation: 'Uses Flexbox to push navigation brand and actions apart while centering them vertically.' },
          { lines: '12-16', explanation: 'Builds a fluid 2D grid whose columns automatically wrap whenever space drops below 220px.' }
        ]
      }
    ]
  },
  'RWD-103': {
    background:
      'Modern users visit web apps on 360px smartphones, tablets, laptops, and ultrawide monitors. Mobile-first Responsive Web Design pairs fluid CSS units, adaptive media queries, and WCAG accessibility guidelines so content stays effortless on every screen and assistive tool.',
    terminology: [
      { term: 'Mobile-First', definition: 'Writing baseline CSS for narrow mobile screens first, then layering enhancements via min-width media queries.' },
      { term: 'Fluid Unit', definition: 'Relative units like rem, %, vw, and clamp() that scale smoothly instead of locking fixed pixel widths.' },
      { term: 'Breakpoint', definition: 'A viewport width condition (@media (min-width: 768px)) where layout columns or spacing adapt.' },
      { term: 'WCAG AA Contrast', definition: 'Minimum color contrast ratio (4.5:1 for normal text) ensuring readability for low-vision users.' }
    ],
    realWorldApps: [
      'Educational portals accessible smoothly on budget Android phones over mobile networks',
      'Public healthcare, civic, and banking portals meeting inclusive WCAG standards',
      'E-commerce catalogs adapting from single-column phone feeds to 4-column desktop storefronts'
    ],
    commonMistakes: [
      { mistake: 'Hardcoding width: 1200px on containers, triggering horizontal scrollbars on phones.', fix: 'Use width: 100%; max-width: 1200px; margin-inline: auto;.' },
      { mistake: 'Hiding keyboard focus outlines with outline: none without replacing them.', fix: 'Keep accessible :focus-visible rings styled clearly to match your brand.' },
      { mistake: 'Tiny tap targets (<32px) tightly packed on mobile toolbars.', fix: 'Aim for at least 44×44px interactive touch areas on mobile viewports.' }
    ],
    bestPractices: [
      'Always test layouts at 360px, 768px, 1024px, and 1440px viewport widths.',
      'Use clamp(1.5rem, 4vw, 2.75rem) for responsive headings that stay proportional.',
      'Apply max-width: 100%; height: auto; to images so media never clips containers.'
    ],
    codeExamples: [
      {
        title: 'Mobile-First Adaptive Layout with Fluid Type',
        language: 'css',
        code: `.hero-title { font-size: clamp(1.6rem, 4vw, 3rem); }\n.cards { display: grid; grid-template-columns: 1fr; gap: 1rem; }\n@media (min-width: 640px) {\n  .cards { grid-template-columns: repeat(2, 1fr); }\n}\n@media (min-width: 1024px) {\n  .cards { grid-template-columns: repeat(3, 1fr); }\n}\nimg { max-width: 100%; height: auto; display: block; }`,
        lineByLine: [
          { lines: '1', explanation: 'Scales headline smoothly between 1.6rem on phones and 3rem on desktops.' },
          { lines: '2', explanation: 'Mobile default renders one clean full-width column with consistent gap.' },
          { lines: '3-8', explanation: 'Progressive min-width breakpoints expand gracefully to 2 columns on tablets and 3 on desktops.' },
          { lines: '9', explanation: 'Prevents images from overflowing narrow viewports while preserving aspect ratio.' }
        ]
      }
    ]
  },
  'JS-104': {
    background:
      'JavaScript brings logic, interactivity, and live server communication directly into the browser (and onto servers via Node.js). Understanding ES6+ scoping, immutable array transforms, DOM event listeners, and async/await promises is essential for every modern web engineer.',
    terminology: [
      { term: 'Closure', definition: 'A function that remembers and accesses variables from its surrounding lexical scope even after the outer function returns.' },
      { term: 'Promise', definition: 'An object representing the eventual completion (resolved) or failure (rejected) of an asynchronous operation.' },
      { term: 'Pure Function', definition: 'A deterministic function whose output depends solely on its inputs without mutating external state.' },
      { term: 'Event Delegation', definition: 'Attaching one listener to a parent element to handle events bubbling up from many dynamic child elements.' }
    ],
    realWorldApps: [
      'Interactive quiz engines, real-time dashboards, search/filter bars, and rich form validators',
      'SPA/Next.js frontends communicating with authenticated REST APIs via fetch + async/await',
      'Browser extensions, offline-first PWAs using localStorage/IndexedDB, and canvas visualizations'
    ],
    commonMistakes: [
      { mistake: 'Using var instead of const/let, causing accidental function-scope hoisting bugs.', fix: 'Default to const; use let strictly when reassignment is required.' },
      { mistake: 'Comparing with loose equality (==) instead of strict equality (===).', fix: 'Always use === and !== to prevent silent type-coercion surprises.' },
      { mistake: 'Ignoring res.ok when using fetch() (HTTP 404/500 does not throw automatically!).', fix: 'Always check if (!res.ok) throw new Error(...) before parsing JSON.' }
    ],
    bestPractices: [
      'Use .map(), .filter(), and .reduce() for readable non-mutating collection transforms.',
      'Wrap await fetch() inside try/catch blocks and surface user-friendly error messages.',
      'Sanitize/escape untrusted strings and prefer textContent over innerHTML to avoid XSS.'
    ],
    codeExamples: [
      {
        title: 'Immutable Filtering + Async Fetch Pattern',
        language: 'javascript',
        code: `async function loadPassingStudents(url) {\n  try {\n    const res = await fetch(url);\n    if (!res.ok) throw new Error(\`HTTP \${res.status}\`);\n    const students = await res.json();\n    return students\n      .filter((s) => s.score >= 70)\n      .map((s) => ({ name: s.name, grade: s.score >= 85 ? 'A' : 'B' }));\n  } catch (err) {\n    console.error('Failed to load students:', err.message);\n    return [];\n  }\n}`,
        lineByLine: [
          { lines: '1', explanation: 'Declares an async function that returns a Promise resolving to filtered results.' },
          { lines: '3-4', explanation: 'Awaits the HTTP response and explicitly throws if status is outside 200-299.' },
          { lines: '5', explanation: 'Parses the JSON response body asynchronously.' },
          { lines: '6-8', explanation: 'Chains pure filter() and map() transforms without mutating the original array.' },
          { lines: '9-12', explanation: 'Catches network or parsing failures gracefully and returns a safe empty fallback array.' }
        ]
      }
    ]
  },
  'PY-105': {
    background:
      'Python prioritizes clarity, expressiveness, and batteries-included productivity. From automation scripts and CLI management systems to REST backends (Django/Flask/FastAPI) and AI/ML pipelines, clean Python idioms accelerate engineering across domains.',
    terminology: [
      { term: 'List Comprehension', definition: 'Concise syntax ([expr for x in items if cond]) creating transformed or filtered lists cleanly.' },
      { term: 'Dictionary (dict)', definition: 'Hash-table mapping providing average O(1) lookup, insert, and update by immutable key.' },
      { term: 'Type Hint', definition: 'Optional static signature annotation (e.g., name: str) that boosts clarity and editor checking.' },
      { term: 'Exception Handling', definition: 'Structured try / except / finally blocks catching runtime errors cleanly without crashing.' }
    ],
    realWorldApps: [
      'CLI automation utilities, payroll/expense trackers, and student record processors',
      'Web APIs built with Django, Flask, or FastAPI powering SaaS platforms',
      'Data engineering, machine learning, RAG AI agents, and scientific computing'
    ],
    commonMistakes: [
      { mistake: 'Using mutable default arguments like def add(item, bucket=[]):.', fix: 'Use None as default and create a fresh list inside the function body.' },
      { mistake: 'Catching bare except: silently hiding KeyboardInterrupt or real bugs.', fix: 'Catch specific exceptions like except (ValueError, FileNotFoundError) as exc:.' },
      { mistake: 'Opening files without a with context manager, risking leaked file handles.', fix: 'Always use with open(path, "r", encoding="utf-8") as f:.' }
    ],
    bestPractices: [
      'Keep functions small, type-hinted, and single-purpose with clear docstrings.',
      'Prefer pathlib.Path and context managers (with open(...)) for safe file I/O.',
      'Validate user input at CLI/API boundaries before performing calculations or writes.'
    ],
    codeExamples: [
      {
        title: 'Clean Dataclass + Safe JSON Storage Pattern',
        language: 'python',
        code: `from dataclasses import dataclass, asdict\nimport json\nfrom pathlib import Path\n\n@dataclass\nclass Student:\n    name: str\n    score: float\n\ndef save_students(path: Path, rows: list[Student]) -> None:\n    payload = [asdict(r) for r in rows if r.score >= 0]\n    path.write_text(json.dumps(payload, indent=2), encoding="utf-8")`,
        lineByLine: [
          { lines: '1-3', explanation: 'Imports standard library dataclass, JSON serializer, and modern Path helper.' },
          { lines: '5-8', explanation: 'Defines a typed Student model generating __init__ and __repr__ automatically.' },
          { lines: '10-12', explanation: 'Filters valid non-negative rows, converts dataclasses to dicts, and writes clean UTF-8 JSON safely.' }
        ]
      }
    ]
  },
  'C-106': {
    background:
      'C gives you direct visibility into how CPUs, stack frames, heap memory, and operating systems operate. Compiling straight to native machine code without garbage collection teaches disciplined ownership, pointer arithmetic, and systems-level performance intuition.',
    terminology: [
      { term: 'Pointer', definition: 'A variable holding the memory address of another value (int *p = &x;).' },
      { term: 'Stack vs Heap', definition: 'Stack stores automatic local function frames; Heap stores dynamic allocations created via malloc/calloc and released with free.' },
      { term: 'Buffer Overflow', definition: 'Writing more bytes than an array can hold, corrupting neighboring memory or creating security holes.' },
      { term: 'Struct', definition: 'A composite value type grouping related fields contiguously in memory.' }
    ],
    realWorldApps: [
      'Operating system kernels (Linux), embedded microcontrollers, and IoT firmware',
      'Database engines (PostgreSQL, SQLite), compilers, and high-frequency networking stacks',
      'Language runtimes powering Python (CPython) and Node.js native modules'
    ],
    commonMistakes: [
      { mistake: 'Forgetting to check whether malloc() or realloc() returned NULL.', fix: 'Always verify allocation pointers before dereferencing or writing data.' },
      { mistake: 'Using unsafe gets() or unbounded scanf("%s") risking buffer overflow.', fix: 'Use bounded fgets(buf, sizeof(buf), stdin) and explicit length limits.' },
      { mistake: 'Forgetting free(ptr) or using memory after calling free (use-after-free).', fix: 'Pair every allocation with a matching free() and set ptr = NULL afterward.' }
    ],
    bestPractices: [
      'Always compile with gcc -Wall -Wextra -std=c11 and fix every warning.',
      'Pass array length alongside pointers into functions that read or mutate buffers.',
      'Keep pointer ownership documented clearly so callers know who frees heap memory.'
    ],
    codeExamples: [
      {
        title: 'Safe Dynamic Array Allocation & Cleanup',
        language: 'c',
        code: `#include <stdio.h>\n#include <stdlib.h>\n\nint main(void) {\n    size_t n = 3;\n    int *scores = malloc(n * sizeof(int));\n    if (!scores) return 1;\n    scores[0] = 85; scores[1] = 92; scores[2] = 78;\n    int sum = 0;\n    for (size_t i = 0; i < n; i++) sum += scores[i];\n    printf("Average: %.2f\\n", (double)sum / n);\n    free(scores);\n    scores = NULL;\n    return 0;\n}`,
        lineByLine: [
          { lines: '1-2', explanation: 'Includes standard I/O (printf) and heap allocation (malloc/free) headers.' },
          { lines: '6-7', explanation: 'Allocates 3 integers on the heap and exits safely if memory allocation fails.' },
          { lines: '8-10', explanation: 'Populates elements and computes exact integer sum using size_t loop indexing.' },
          { lines: '11', explanation: 'Casts sum to double so division preserves fractional decimals.' },
          { lines: '12-13', explanation: 'Releases heap memory and clears dangling pointer to NULL.' }
        ]
      }
    ]
  },
  'CPP-201': {
    background:
      'Modern C++ (C++17/20) combines zero-cost systems performance with strong static typing, object-oriented design, templates, and the Standard Template Library (STL). RAII eliminates manual cleanup bugs by tying resource release directly to object lifetimes.',
    terminology: [
      { term: 'RAII', definition: 'Resource Acquisition Is Initialization — tying memory, file, or lock lifetimes to constructors and destructors.' },
      { term: 'STL Container', definition: 'Generic tested data structures like std::vector, std::unordered_map, and std::set.' },
      { term: 'Smart Pointer', definition: 'Ownership wrapper (std::unique_ptr, std::shared_ptr) freeing heap memory automatically.' },
      { term: 'const-correctness', definition: 'Marking non-mutating parameters and methods const to catch unintended side effects at compile time.' }
    ],
    realWorldApps: [
      'Game engines (Unreal), 3D CAD rendering, audio DSP, and robotics middleware (ROS 2)',
      'High-throughput financial trading engines, browsers (Chromium), and ML inference kernels',
      'Distributed storage systems and desktop performance-critical tools'
    ],
    commonMistakes: [
      { mistake: 'Using raw owning new / delete instead of std::vector or std::unique_ptr.', fix: 'Prefer stack values, STL containers, and smart pointers for automatic exception-safe cleanup.' },
      { mistake: 'Passing large std::vector or std::string by value when read-only.', fix: 'Pass by const reference (const std::string& name) to avoid costly copies.' },
      { mistake: 'Dereferencing end() iterators or unguarded vector out-of-bounds indices.', fix: 'Check iter != map.end() and use .at(i) when bounds validation is desired.' }
    ],
    bestPractices: [
      'Compile with -std=c++17 -Wall -Wextra and treat warnings seriously.',
      'Prefer std::unordered_map for fast O(1) lookups and std::sort with lambdas.',
      'Separate interface declarations (.hpp) from implementation logic (.cpp).'
    ],
    codeExamples: [
      {
        title: 'RAII + STL Vector & Algorithm Filtering',
        language: 'cpp',
        code: `#include <algorithm>\n#include <iostream>\n#include <vector>\n\nint main() {\n    std::vector<int> scores = {64, 91, 78, 88};\n    std::sort(scores.begin(), scores.end());\n    int passed = std::count_if(scores.begin(), scores.end(),\n        [](int s) { return s >= 70; });\n    std::cout << "Passed: " << passed << " / " << scores.size() << std::endl;\n    return 0;\n}`,
        lineByLine: [
          { lines: '1-3', explanation: 'Loads STL algorithms, console streams, and dynamic vector container.' },
          { lines: '6-7', explanation: 'Stores values contiguously with zero manual new/delete and sorts ascending.' },
          { lines: '8-9', explanation: 'Uses a concise lambda predicate with std::count_if to count scores >= 70.' },
          { lines: '10', explanation: 'Outputs result cleanly before vector frees memory automatically at scope exit.' }
        ]
      }
    ]
  },
  'JAVA-202': {
    background:
      'Java runs reliably across operating systems via the JVM (Java Virtual Machine). Its strong static typing, interface-driven OOP design, mature Collections & Stream APIs, and ecosystem (Spring Boot, Android) make it a cornerstone of enterprise software engineering.',
    terminology: [
      { term: 'JVM', definition: 'Java Virtual Machine — executes compiled platform-independent bytecode with automatic garbage collection.' },
      { term: 'Interface', definition: 'A behavioral contract declaring methods classes must implement, enabling clean polymorphism.' },
      { term: 'Stream API', definition: 'Declarative pipeline (filter, map, collect) processing Java collections cleanly.' },
      { term: 'Checked Exception', definition: 'An exception verified at compile time requiring explicit catch or throws declaration.' }
    ],
    realWorldApps: [
      'Banking cores, payment gateways, insurance platforms, and telecom backends (Spring Boot)',
      'Native Android mobile ecosystems and large enterprise ERP services',
      'Big data infrastructure such as Apache Kafka, Spark, and Elasticsearch'
    ],
    commonMistakes: [
      { mistake: 'Comparing Java String values using == instead of .equals().', fix: 'Use "admin".equals(role) or Objects.equals(a, b) to compare content safely without NullPointerException.' },
      { mistake: 'Using double/float for financial currency amounts.', fix: 'Use BigDecimal or integer cents to avoid IEEE-754 rounding errors.' },
      { mistake: 'Swallowing exceptions in empty catch (Exception e) {} blocks.', fix: 'Log context or rethrow domain-specific exceptions meaningfully.' }
    ],
    bestPractices: [
      'Program to interfaces (List<String>, Map<String, Account>) rather than concrete classes.',
      'Close files and streams automatically using try-with-resources.',
      'Organize projects cleanly into model, service, repository, and exception packages.'
    ],
    codeExamples: [
      {
        title: 'Interface Polymorphism & Stream Pipeline',
        language: 'java',
        code: `import java.util.List;\n\npublic class Main {\n    public static void main(String[] args) {\n        List<Integer> scores = List.of(55, 82, 94, 71);\n        long passed = scores.stream()\n            .filter(s -> s >= 70)\n            .count();\n        System.out.println("Students passed: " + passed);\n    }\n}`,
        lineByLine: [
          { lines: '1', explanation: 'Imports the immutable List interface from java.util.' },
          { lines: '5', explanation: 'Creates an unmodifiable sample list cleanly using Java List.of().' },
          { lines: '6-8', explanation: 'Opens a Stream pipeline filtering values >= 70 and counts matches declaratively.' },
          { lines: '9', explanation: 'Prints the total count to standard output.' }
        ]
      }
    ]
  },
  'PHP-203': {
    background:
      'PHP powers a huge percentage of dynamic web portals, CMS ecosystems, and REST APIs. Modern PHP 8+ features strict typing, clean OOP, Composer packages, Laravel MVC, and robust PDO database parameterization that eliminate legacy vulnerabilities.',
    terminology: [
      { term: 'PDO', definition: 'PHP Data Objects — a consistent, secure database abstraction layer supporting prepared statements.' },
      { term: 'Prepared Statement', definition: 'Separates SQL structure from bound parameters so attackers cannot inject SQL syntax.' },
      { term: 'XSS Escaping', definition: 'Encoding output characters via htmlspecialchars() so user input renders as plain text, never executable script.' },
      { term: 'CSRF Token', definition: 'An unpredictable per-session secret confirming a POST request genuinely originated from your form.' }
    ],
    realWorldApps: [
      'Custom school, NGO, and business management web portals with Laravel/PHP 8',
      'WordPress/Drupal publishing systems and lightweight cPanel/Apache deployments',
      'Fast server-side JSON REST endpoints backed by MySQL or PostgreSQL'
    ],
    commonMistakes: [
      { mistake: 'Interpolating $_POST["email"] directly inside a SQL query string.', fix: 'Always use $pdo->prepare("... WHERE email = ?") and $stmt->execute([$email]).' },
      { mistake: 'Echoing raw user input directly into HTML templates.', fix: 'Escape output with htmlspecialchars($val, ENT_QUOTES, "UTF-8").' },
      { mistake: 'Omitting declare(strict_types=1); allowing silent type bugs.', fix: 'Enable strict types and check isset()/filter_input() on incoming values.' }
    ],
    bestPractices: [
      'Hash passwords exclusively with password_hash(..., PASSWORD_DEFAULT) and verify with password_verify().',
      'Return proper HTTP status codes and Content-Type: application/json on API routes.',
      'Validate CSRF tokens on every state-changing POST/PUT/DELETE form submission.'
    ],
    codeExamples: [
      {
        title: 'Secure PDO Prepared Query & JSON Response',
        language: 'php',
        code: `<?php\ndeclare(strict_types=1);\nheader('Content-Type: application/json');\n\n// Parameterized query prevents SQL injection\nfunction findStudentByEmail(PDO $pdo, string $email): ?array {\n    $stmt = $pdo->prepare('SELECT id, full_name FROM users WHERE email = ? LIMIT 1');\n    $stmt->execute([$email]);\n    $row = $stmt->fetch(PDO::FETCH_ASSOC);\n    return $row ?: null;\n}`,
        lineByLine: [
          { lines: '1-3', explanation: 'Enables strict scalar typing and marks the response MIME type as JSON.' },
          { lines: '6', explanation: 'Declares typed parameters and nullable array return type.' },
          { lines: '7-8', explanation: 'Prepares SQL with placeholder ? and passes email safely as bound data.' },
          { lines: '9-10', explanation: 'Fetches associative row or cleanly returns null when no match exists.' }
        ]
      }
    ]
  },
  'SQL-107': {
    background:
      'Relational databases store structured data safely with ACID transactions, foreign-key integrity, and powerful declarative SQL queries. Designing normalized schemas prevents duplicated anomalies, while B-tree indexes keep reads blazingly fast as tables grow into millions of rows.',
    terminology: [
      { term: 'Primary Key / Foreign Key', definition: 'Unique row identifier paired with a constrained link referencing another table’s primary key.' },
      { term: 'Normalization (3NF)', definition: 'Organizing tables to eliminate redundant storage and insert/update/delete anomalies.' },
      { term: 'JOIN', definition: 'Combining related rows across tables based on matching key columns (INNER keeps matches; LEFT keeps all left rows).' },
      { term: 'B-Tree Index', definition: 'Sorted tree structure turning full table scans O(n) into fast logarithmic O(log n) lookups.' }
    ],
    realWorldApps: [
      'Student registration, grading, attendance, and certificate verification registries',
      'Banking ledgers, inventory/ERP systems, and e-commerce order pipelines',
      'Business intelligence dashboards powered by GROUP BY, CTEs, and window functions'
    ],
    commonMistakes: [
      { mistake: 'Running UPDATE or DELETE without a WHERE clause.', fix: 'Preview affected rows with SELECT first or wrap destructive changes inside a transaction.' },
      { mistake: 'Using SELECT * on large production tables instead of named columns.', fix: 'Project only the columns you need to reduce network and memory cost.' },
      { mistake: 'Leaving foreign-key columns unindexed on high-traffic JOIN tables.', fix: 'Create indexes on foreign keys and frequently filtered columns.' }
    ],
    bestPractices: [
      'Add explicit NOT NULL, UNIQUE, CHECK, and ON DELETE rules in table DDL.',
      'Inspect slow queries with EXPLAIN ANALYZE before guessing optimizations.',
      'Always use parameterized queries inside application code.'
    ],
    codeExamples: [
      {
        title: 'Normalized Enrollment Query with LEFT JOIN & GROUP BY',
        language: 'sql',
        code: `SELECT\n  c.code,\n  c.title,\n  COUNT(e.id) AS total_enrollments\nFROM courses c\nLEFT JOIN student_enrollments e ON e.course_id = c.id\nWHERE c.is_published = TRUE\nGROUP BY c.id, c.code, c.title\nORDER BY total_enrollments DESC;`,
        lineByLine: [
          { lines: '1-4', explanation: 'Selects course identifiers and aggregates total enrollment count per course.' },
          { lines: '5-6', explanation: 'LEFT JOIN preserves published courses even when they have zero enrollments yet.' },
          { lines: '7', explanation: 'Filters out unpublished draft courses before aggregation.' },
          { lines: '8-9', explanation: 'Groups rows by course identity and ranks most popular courses first.' }
        ]
      }
    ]
  },
  'REACT-204': {
    background:
      'React revolutionized frontend development by expressing UI as a pure function of state (`UI = f(state)`). Composable components, unidirectional props flow, and Hooks (`useState`, `useEffect`, `useMemo`, custom hooks) make complex dashboards predictable and maintainable.',
    terminology: [
      { term: 'JSX', definition: 'Syntax extension letting you declare UI component trees cleanly inside JavaScript/TypeScript.' },
      { term: 'Props vs State', definition: 'Props are read-only inputs from a parent; State is reactive internal data owned by the component.' },
      { term: 'Hook', definition: 'Functions prefixed with use* (useState, useEffect) giving functional components state and lifecycle logic.' },
      { term: 'Reconciliation', definition: 'React’s diffing pass updating only the exact DOM nodes changed between renders.' }
    ],
    realWorldApps: [
      'Interactive LMS portals, analytics dashboards, project boards, and SaaS web apps',
      'Design-system component libraries reused across web and mobile (React Native)',
      'Real-time collaborative interfaces with optimistic UI updates'
    ],
    commonMistakes: [
      { mistake: 'Mutating state directly (items.push(x)) instead of creating a new array.', fix: 'Use immutable updates: setItems((prev) => [...prev, x]).' },
      { mistake: 'Using array index as key when rendering reorderable/deletable lists.', fix: 'Use a stable unique record id (key={item.id}).' },
      { mistake: 'Omitting dependency items or cleanup functions inside useEffect.', fix: 'Declare accurate dependency arrays and cancel stale requests/timers on unmount.' }
    ],
    bestPractices: [
      'Keep components focused and extract reusable stateful logic into custom hooks.',
      'Always handle loading, empty, success, and error UI states explicitly.',
      'Derive computed values (filtered lists, totals) during render instead of duplicating state.'
    ],
    codeExamples: [
      {
        title: 'Controlled Form + Immutable List State in React',
        language: 'javascript',
        code: `import { useState } from 'react';\n\nexport function TaskList() {\n  const [tasks, setTasks] = useState([]);\n  const [text, setText] = useState('');\n\n  const addTask = (e) => {\n    e.preventDefault();\n    if (!text.trim()) return;\n    setTasks((prev) => [...prev, { id: Date.now(), title: text.trim() }]);\n    setText('');\n  };\n\n  return (\n    <form onSubmit={addTask}>\n      <input value={text} onChange={(e) => setText(e.target.value)} />\n      <button type="submit">Add ({tasks.length})</button>\n    </form>\n  );\n}`,
        lineByLine: [
          { lines: '4-5', explanation: 'Declares reactive task array state and controlled text input state.' },
          { lines: '7-12', explanation: 'Prevents page reload, rejects blank strings, appends immutably, and clears input.' },
          { lines: '14-18', explanation: 'Binds input value directly to React state and displays live task count.' }
        ]
      }
    ]
  },
  'NODE-205': {
    background:
      'Node.js brings JavaScript/TypeScript to non-blocking server engineering. Express structures APIs cleanly through composable middleware pipelines that enforce authentication, RBAC authorization, rate limiting, Zod validation, and centralized error handling.',
    terminology: [
      { term: 'Middleware', definition: 'Request interceptor function (req, res, next) handling auth, logging, validation, or errors.' },
      { term: 'JWT', definition: 'Signed JSON Web Token transmitting verified user identity claims between client and backend.' },
      { term: 'RBAC', definition: 'Role-Based Access Control enforcing server-side permissions based on verified database roles.' },
      { term: 'Idempotency', definition: 'Property where repeating the same PUT/DELETE request yields the exact same server state.' }
    ],
    realWorldApps: [
      'Centralized REST APIs serving web portals, admin dashboards, and mobile apps simultaneously',
      'Microservices handling authentication, notifications, webhooks, and PDF/QR generation',
      'Real-time chat, live class coordination, and payment processing backends'
    ],
    commonMistakes: [
      { mistake: 'Trusting role or userId sent inside req.body instead of the verified auth token + DB.', fix: 'Always read identity strictly from req.user populated by JWT + database lookup.' },
      { mistake: 'Calling next() inside an async route without try/catch, hanging requests.', fix: 'Wrap async handlers in try/catch and pass errors to next(err).' },
      { mistake: 'Leaving CORS wide open (origin: "*") with credentials enabled.', fix: 'Restrict CORS origins strictly to verified frontend environment URLs.' }
    ],
    bestPractices: [
      'Validate every incoming body/param with Zod before touching PostgreSQL.',
      'Return consistent JSON envelopes ({ success, data, error }) with accurate HTTP status codes.',
      'Store secrets exclusively inside environment variables — never commit .env files.'
    ],
    codeExamples: [
      {
        title: 'Protected Express Route with Zod Validation & RBAC',
        language: 'javascript',
        code: `import { Router } from 'express';\nimport { z } from 'zod';\n\nconst createItemSchema = z.object({ title: z.string().trim().min(3).max(120) });\nexport const router = Router();\n\nrouter.post('/items', authenticate, requireRoles('ADMIN'), (req, res, next) => {\n  const parsed = createItemSchema.safeParse(req.body);\n  if (!parsed.success) {\n    return res.status(400).json({ success: false, error: parsed.error.flatten() });\n  }\n  return res.status(201).json({ success: true, data: parsed.data });\n});`,
        lineByLine: [
          { lines: '4', explanation: 'Defines a strict runtime schema rejecting short, blank, or oversized titles.' },
          { lines: '7', explanation: 'Chains authentication and server-side ADMIN role verification before handler logic.' },
          { lines: '8-11', explanation: 'Returns HTTP 400 with field-level details if validation fails.' },
          { lines: '12', explanation: 'Responds with HTTP 201 Created and sanitized parsed output.' }
        ]
      }
    ]
  },
  'WEB-206': {
    background:
      'Full-stack engineering connects presentation UI, business APIs, authentication, databases, file storage, and deployment infrastructure into one cohesive, resilient product. Understanding cross-tier contracts prevents integration surprises and security leaks.',
    terminology: [
      { term: 'Three-Tier Architecture', definition: 'Separation of frontend presentation, backend API business rules, and persistent database storage.' },
      { term: 'CORS', definition: 'Cross-Origin Resource Sharing — browser security header allowlisting authorized frontend origins.' },
      { term: 'Environment Variable', definition: 'Runtime configuration key injected outside source code to keep secrets safe across environments.' },
      { term: 'Health Check', definition: 'Lightweight endpoint (/api/health) allowing monitors and orchestrators to verify uptime.' }
    ],
    realWorldApps: [
      'Multi-portal SaaS systems (e.g., separate Student Portal and Admin/Trainer Management Portal)',
      'Cloud-hosted e-commerce, healthcare, fintech, and e-learning platforms',
      'Enterprise internal workflow portals uniting React/Next.js, REST APIs, and PostgreSQL'
    ],
    commonMistakes: [
      { mistake: 'Putting private API keys (GEMINI_API_KEY, DB passwords) in NEXT_PUBLIC_* vars.', fix: 'Only expose public URLs to frontend bundles; proxy all secret calls through the backend.' },
      { mistake: 'Enforcing permissions only by hiding frontend buttons.', fix: 'Duplicate UX visibility cleanly AND strictly enforce every permission inside backend middleware.' },
      { mistake: 'Shipping without running production typecheck and build verification first.', fix: 'Run tsc --noEmit, automated tests, and full production builds before deploying.' }
    ],
    bestPractices: [
      'Centralize frontend API calls inside a single typed wrapper managing auth tokens and errors.',
      'Document .env.example clearly alongside automated migration and seed commands.',
      'Use database transactions when updating related tables (e.g., certificate + QR record).'
    ],
    codeExamples: [
      {
        title: 'Resilient Frontend API Client Wrapper',
        language: 'javascript',
        code: `export async function apiRequest(baseUrl, path, token, options = {}) {\n  const res = await fetch(\`\${baseUrl}\${path}\`, {\n    ...options,\n    headers: {\n      'Content-Type': 'application/json',\n      ...(token ? { Authorization: \`Bearer \${token}\` } : {}),\n      ...options.headers\n    }\n  });\n  const body = await res.json().catch(() => ({}));\n  if (!res.ok) throw new Error(body?.message || \`Request failed (\${res.status})\`);\n  return body;\n}`,
        lineByLine: [
          { lines: '1-2', explanation: 'Combines base API URL and route path in one consistent helper.' },
          { lines: '4-8', explanation: 'Attaches JSON content header and Bearer JWT token only when signed in.' },
          { lines: '10-12', explanation: 'Safely parses JSON error envelopes and surfaces meaningful messages on failure.' }
        ]
      }
    ]
  },
  'DSA-207': {
    background:
      'Data structures organize information for efficient operations, while algorithms define step-by-step procedures transforming that data. Analyzing worst-case growth using Big-O notation differentiates software that stalls at 10,000 records from software scaling effortlessly to millions.',
    terminology: [
      { term: 'Big-O Notation', definition: 'Upper-bound measure describing how runtime or memory grows relative to input size n.' },
      { term: 'Hash Table', definition: 'Structure mapping keys to buckets for average O(1) lookup, insert, and delete.' },
      { term: 'BFS vs DFS', definition: 'Breadth-First Search explores level-by-level via queue (shortest unweighted path); Depth-First explores deep via stack/recursion.' },
      { term: 'Dynamic Programming', definition: 'Optimizing recursive problems by caching overlapping subproblem results (memoization/tabulation).' }
    ],
    realWorldApps: [
      'Search autocomplete, caching layers, route navigation maps, and social graph ranking',
      'Compiler syntax trees, task dependency schedulers, and database B-tree indexing',
      'Technical engineering interviews and latency-sensitive backend systems'
    ],
    commonMistakes: [
      { mistake: 'Nesting linear searches inside loops causing hidden O(n²) slowdowns.', fix: 'Pre-index lookups into a Set or dict/Map for O(n) total time.' },
      { mistake: 'Running binary search on an unsorted array.', fix: 'Confirm sorted invariant first (or sort once before repeated binary searches).' },
      { mistake: 'Forgetting base cases or visited sets in recursive/graph traversals.', fix: 'Guard recursion with explicit base cases and track visited nodes to prevent infinite cycles.' }
    ],
    bestPractices: [
      'Measure both time and auxiliary space complexity before choosing an algorithm.',
      'Test edge cases: empty input, 1 element, duplicates, negative values, and disconnected graphs.',
      'Benchmark empirically alongside theoretical Big-O math.'
    ],
    codeExamples: [
      {
        title: 'BFS Shortest Path on an Unweighted Graph',
        language: 'python',
        code: `from collections import deque\n\ndef bfs_shortest_path(graph: dict[str, list[str]], start: str, goal: str) -> list[str]:\n    queue = deque([[start]])\n    visited = {start}\n    while queue:\n        path = queue.popleft()\n        node = path[-1]\n        if node == goal:\n            return path\n        for nxt in graph.get(node, []):\n            if nxt not in visited:\n                visited.add(nxt)\n                queue.append(path + [nxt])\n    return []`,
        lineByLine: [
          { lines: '1', explanation: 'Uses deque for O(1) popleft() FIFO queue operations.' },
          { lines: '4-5', explanation: 'Seeds queue with starting path and marks start visited to prevent cycles.' },
          { lines: '6-10', explanation: 'Returns immediately upon reaching goal — guaranteed shortest hop count.' },
          { lines: '11-14', explanation: 'Enqueues unseen neighbor paths marking each visited right upon discovery.' }
        ]
      }
    ]
  },
  'CS-108': {
    background:
      'Every high-level framework sits on top of core computer science primitives: binary data encoding, CPU/RAM execution, operating system processes, DNS/TCP/TLS/HTTP internet protocols, and Git version control history.',
    terminology: [
      { term: 'Byte & Hexadecimal', definition: 'An 8-bit byte represents 256 states (00–FF in hex), compactly expressing binary data.' },
      { term: 'DNS', definition: 'Domain Name System translating human hostnames (example.com) into IP addresses.' },
      { term: 'TLS / HTTPS', definition: 'Encrypted transport layer securing HTTP traffic against eavesdropping and tampering.' },
      { term: 'Git Branch', definition: 'An isolated line of commits enabling safe parallel feature development before merging.' }
    ],
    realWorldApps: [
      'Debugging HTTP 401/403/404/500 API failures and TLS certificate issues in production',
      'Collaborating cleanly across engineering teams using Git commits, branches, and PR reviews',
      'Understanding memory usage, UTF-8 text encoding, and latency across networks'
    ],
    commonMistakes: [
      { mistake: 'Committing node_modules/, .next/, dist/, or .env secrets to Git.', fix: 'Configure a thorough .gitignore before your first commit.' },
      { mistake: 'Confusing HTTP 401 Unauthorized (not signed in) with 403 Forbidden (insufficient role).', fix: 'Return 401 when credentials are missing/invalid and 403 when authenticated but unauthorized.' },
      { mistake: 'Working exclusively on main with huge ungrouped commits.', fix: 'Commit logical milestones regularly on descriptive feature branches.' }
    ],
    bestPractices: [
      'Inspect network calls in browser DevTools (status codes, headers, payloads) when debugging.',
      'Write concise imperative commit messages explaining why a change was made.',
      'Remember UTF-8 supports international scripts including Afaan Oromo and Amharic cleanly.'
    ],
    codeExamples: [
      {
        title: 'Base Conversion & HTTP Status Lookup Utility',
        language: 'python',
        code: `STATUS_GUIDE = {200: "OK", 201: "Created", 400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found"}\n\ndef inspect_number(n: int) -> dict[str, str]:\n    return {"dec": str(n), "bin": bin(n), "hex": hex(n)}\n\nprint(inspect_number(42))\nprint("403 means:", STATUS_GUIDE[403])`,
        lineByLine: [
          { lines: '1', explanation: 'Maps common HTTP status codes to clear diagnostic meanings.' },
          { lines: '3-4', explanation: 'Formats a decimal integer into binary and hexadecimal strings.' },
          { lines: '6-7', explanation: 'Outputs number representations alongside HTTP 403 meaning.' }
        ]
      }
    ]
  },
  'SEC-208': {
    background:
      'Defensive cybersecurity protects users, credentials, and institutional trust. By understanding OWASP Top 10 risks — Injection, Broken Access Control, XSS, Weak Auth, and Sensitive Data Exposure — developers build protection directly into architecture instead of bolting it on later.',
    terminology: [
      { term: 'SQL Injection', definition: 'Attacker input altering SQL query logic when strings are concatenated without parameterization.' },
      { term: 'XSS', definition: 'Cross-Site Scripting — malicious scripts executing inside victim browsers due to unescaped output.' },
      { term: 'Broken Access Control', definition: 'Allowing users to read or mutate records outside their authorized role or ownership.' },
      { term: 'Salt & Hash', definition: 'One-way cryptographic password hashing (bcrypt/Argon2id) with random salt protecting against breaches.' }
    ],
    realWorldApps: [
      'Securing student records, exam integrity, financial systems, and certificate registries',
      'Hardening public REST APIs with Helmet headers, rate limiting, and audit logs',
      'Conducting authorized pre-release security reviews and dependency audits'
    ],
    commonMistakes: [
      { mistake: 'Storing plaintext or fast unsalted MD5/SHA-1 password hashes.', fix: 'Always use adaptive password hashing like bcrypt (cost >= 12) or Argon2id.' },
      { mistake: 'Validating file uploads only by client MIME header or hiding admin UI links.', fix: 'Check extensions, file sizes, random stored filenames, and enforce backend RBAC on every route.' },
      { mistake: 'Returning raw database stack traces or password hashes in API JSON.', fix: 'Project explicit safe fields and log internal errors server-side.' }
    ],
    bestPractices: [
      'Apply Principle of Least Privilege to database users, admin roles, and API tokens.',
      'Rate-limit auth/reset endpoints and record immutable audit logs for privileged operations.',
      'Only perform security testing on systems you own or have explicit written permission to test.'
    ],
    codeExamples: [
      {
        title: 'Defensive HTML Escaping & Reset Token Hashing',
        language: 'python',
        code: `import hashlib\nimport html\nimport secrets\n\ndef safe_html(user_text: str) -> str:\n    return html.escape(user_text, quote=True)\n\ndef issue_reset_token() -> tuple[str, str]:\n    raw = secrets.token_urlsafe(32)\n    hashed = hashlib.sha256(raw.encode("utf-8")).hexdigest()\n    return raw, hashed  # send raw to user, store ONLY hashed in DB`,
        lineByLine: [
          { lines: '5-6', explanation: 'Encodes <, >, &, quotes so untrusted text cannot execute as browser script (XSS defense).' },
          { lines: '8-11', explanation: 'Uses CSPRNG entropy and stores only SHA-256 digest in DB so leaks cannot expose valid reset links.' }
        ]
      }
    ]
  },
  'AI-301': {
    background:
      'Large Language Models excel at synthesis and reasoning, yet they hallucinate when asked about private or recent documents. Retrieval-Augmented Generation (RAG) grounds model answers by splitting knowledge into chunks, indexing vector embeddings, retrieving top-k relevant snippets, and enforcing honest citations.',
    terminology: [
      { term: 'Embedding', definition: 'A dense numerical vector capturing the semantic meaning of text so similar topics cluster closely.' },
      { term: 'Cosine Similarity', definition: 'Geometric measure (ranging -1 to 1) comparing direction overlap between two embedding vectors.' },
      { term: 'Chunking', definition: 'Splitting long documents into focused passages preserving context without overflowing token windows.' },
      { term: 'Grounding', definition: 'Requiring AI answers to anchor claims in retrieved source passages and admit uncertainty otherwise.' }
    ],
    realWorldApps: [
      'Intelligent LMS tutors answering questions directly from course modules + general knowledge',
      'Enterprise documentation copilots citing exact internal policy pages',
      'Multilingual educational assistants combining private curriculum with verified web sources'
    ],
    commonMistakes: [
      { mistake: 'Feeding entire unchunked textbooks directly into prompts, diluting relevance and inflating cost.', fix: 'Chunk logically (400-800 chars with metadata) and retrieve only top-k relevant matches.' },
      { mistake: 'Letting the AI fabricate URLs, video IDs, or fake citations when retrieval scores are low.', fix: 'Apply minimum similarity thresholds and output clear uncertainty notices.' },
      { mistake: 'Exposing LLM API keys inside frontend browser bundles.', fix: 'Route all LLM calls exclusively through authenticated backend endpoints.' }
    ],
    bestPractices: [
      'Label internal module citations separately from external/general knowledge answers.',
      'Enforce per-user authorization filters before returning retrieved document chunks.',
      'Maintain evaluation query sets testing both answerable and unanswerable questions.'
    ],
    codeExamples: [
      {
        title: 'Zero-Dependency Cosine Similarity Retriever',
        language: 'python',
        code: `import math\n\ndef cosine_similarity(a: list[float], b: list[float]) -> float:\n    dot = sum(x * y for x, y in zip(a, b))\n    norm_a = math.sqrt(sum(x * x for x in a))\n    norm_b = math.sqrt(sum(y * y for y in b))\n    if norm_a == 0 or norm_b == 0:\n        return 0.0\n    return dot / (norm_a * norm_b)\n\nprint(round(cosine_similarity([1, 2, 0], [2, 4, 0]), 3))`,
        lineByLine: [
          { lines: '3-4', explanation: 'Computes the dot product measuring directional alignment between two vectors.' },
          { lines: '5-8', explanation: 'Guards against division by zero if a document yields an empty zero vector.' },
          { lines: '9-11', explanation: 'Returns normalized similarity score (1.0 indicates identical direction regardless of length).' }
        ]
      }
    ]
  },
  'ML-302': {
    background:
      'Machine Learning discovers predictive patterns directly from data rather than hardcoded rules. Rigorous workflow discipline — clean splits, avoiding data leakage, picking fair evaluation metrics, and recognizing overfitting — separates reliable ML systems from misleading demos.',
    terminology: [
      { term: 'Supervised Learning', definition: 'Training models on labeled input-output pairs for regression (numbers) or classification (categories).' },
      { term: 'Overfitting', definition: 'Memorizing training noise instead of learning patterns that generalize to unseen test data.' },
      { term: 'Data Leakage', definition: 'Accidentally exposing test-set or future information during preprocessing or training.' },
      { term: 'Precision / Recall / F1', definition: 'Classification metrics exposing false positives and false negatives better than raw accuracy.' }
    ],
    realWorldApps: [
      'Early-warning dashboards highlighting students who benefit from extra tutoring',
      'Fraud detection, medical triage assistance, and demand/inventory forecasting',
      'Personalized course and practice-question recommendations based on quiz mastery'
    ],
    commonMistakes: [
      { mistake: 'Evaluating accuracy directly on the same dataset used to fit the model.', fix: 'Always reserve a strictly unseen hold-out test split or cross-validation.' },
      { mistake: 'Relying solely on raw accuracy on highly imbalanced classes (e.g., 95% negative).', fix: 'Inspect confusion matrix, Precision, Recall, and F1-score per class.' },
      { mistake: 'Treating ML predictions as absolute truth without ethics/fairness review.', fix: 'Keep human oversight on high-stakes educational or hiring decisions.' }
    ],
    bestPractices: [
      'Start with a simple explainable baseline before trying complex models.',
      'Fix random seeds so experiments stay reproducible across runs.',
      'Document dataset origin, limitations, missing-value handling, and feature engineering steps.'
    ],
    codeExamples: [
      {
        title: 'Mean Absolute Error (MAE) & Simple Linear Predictor',
        language: 'python',
        code: `def predict(x: float, w: float = 2.0, b: float = 50.0) -> float:\n    return w * x + b\n\ndef mae(y_true: list[float], y_pred: list[float]) -> float:\n    errors = [abs(t - p) for t, p in zip(y_true, y_pred)]\n    return sum(errors) / len(errors)\n\nactual = [60, 74, 80]\npreds = [predict(h) for h in [5, 10, 15]]\nprint("MAE:", round(mae(actual, preds), 2))`,
        lineByLine: [
          { lines: '1-2', explanation: 'Computes linear hypothesis y_hat = w*x + b.' },
          { lines: '4-6', explanation: 'Calculates average absolute difference between ground truth and predictions.' },
          { lines: '8-10', explanation: 'Evaluates predictions cleanly in interpretable score units.' }
        ]
      }
    ]
  },
  'SWE-303': {
    background:
      'Production software lives for years across changing teams and requirements. Clean modular boundaries (SOLID), automated unit/integration testing, repeatable CI/CD pipelines, and documented architecture decisions let teams move fast without breaking existing guarantees.',
    terminology: [
      { term: 'SOLID Principles', definition: 'Five design guidelines keeping classes/modules cohesive, extensible, and loosely coupled.' },
      { term: 'Integration Test', definition: 'Automated check verifying multiple components (routes + auth + DB) behave accurately together.' },
      { term: 'CI/CD', definition: 'Continuous Integration / Delivery automating typecheck, tests, builds, and deployments on every change.' },
      { term: 'ADR', definition: 'Architecture Decision Record capturing context, chosen design, alternatives, and trade-offs.' }
    ],
    realWorldApps: [
      'Reliable multi-portal platforms handling thousands of learners and certificate audits',
      'Fintech, healthcare, and enterprise backends requiring zero-regression releases',
      'Open-source libraries verified automatically on pull requests via GitHub Actions'
    ],
    commonMistakes: [
      { mistake: 'Packing validation, business rules, SQL queries, and HTTP responses into 600-line handlers.', fix: 'Extract reusable domain helpers (e.g., certificate readiness check) tested directly in isolation.' },
      { mistake: 'Testing only happy paths while ignoring boundary conditions and 403 unauthorized attempts.', fix: 'Write negative tests for invalid input, expired tokens, empty lists, and missing permissions.' },
      { mistake: 'Skipping automated builds/typechecks before merging.', fix: 'Gate merges behind tsc --noEmit, test suite, and production build checks.' }
    ],
    bestPractices: [
      'Keep changes minimal, reversible, and backed by automated regression checks.',
      'Document database backup/recovery strategies and migration rollback paths.',
      'Write meaningful error messages and structured audit logs.'
    ],
    codeExamples: [
      {
        title: 'Pure Domain Helper + Automated Edge-Case Test',
        language: 'javascript',
        code: `import assert from 'node:assert/strict';\n\nexport function calcCompletionPct(done, total) {\n  if (total <= 0) return 0;\n  return Math.min(100, Math.round((done / total) * 100));\n}\n\nassert.equal(calcCompletionPct(0, 0), 0);\nassert.equal(calcCompletionPct(3, 4), 75);\nassert.equal(calcCompletionPct(5, 4), 100);\nconsole.log('Boundary tests passed');`,
        lineByLine: [
          { lines: '1', explanation: 'Uses Node built-in strict assertion module with zero extra dependencies.' },
          { lines: '3-6', explanation: 'Guards zero-division and clamps percentage safely at 100%.' },
          { lines: '8-10', explanation: 'Verifies empty, normal, and overflow boundary cases automatically.' }
        ]
      }
    ]
  },
  'MOB-209': {
    background:
      'Mobile apps place demanding ergonomics and hardware realities front and center: compact touch viewports, variable connectivity, camera/location permission prompts, and offline state persistence. Cross-platform React Native and mobile-first PWAs share React patterns across iOS and Android.',
    terminology: [
      { term: 'Stack / Tab Navigation', definition: 'Screen routing patterns enabling drill-down history (stack) and top-level peer sections (tabs).' },
      { term: 'Runtime Permission', definition: 'Explicit user consent required before opening cameras, microphones, or device sensors.' },
      { term: 'Offline Persistence', definition: 'Caching preferences and drafts locally (AsyncStorage/localStorage) for resilient weak-network UX.' },
      { term: 'Safe Area / Touch Target', definition: 'Respecting notches/home bars and keeping clickable buttons >= 44×44px.' }
    ],
    realWorldApps: [
      'Student mobile portals for scanning classroom QR attendance codes and offline reading',
      'Field logistics, mobile banking, telemedicine, and delivery companion applications',
      'Cross-platform startups shipping iOS + Android from a single TypeScript codebase'
    ],
    commonMistakes: [
      { mistake: 'Crashing or showing a blank screen when a user denies camera permission.', fix: 'Render a clear explanation and provide a validated manual fallback option.' },
      { mistake: 'Hardcoding fixed pixel widths ignoring small 360px phones or screen rotation.', fix: 'Use Flexbox percentages, ScrollView, and SafeAreaView layouts.' },
      { mistake: 'Storing sensitive secrets unencrypted in local storage.', fix: 'Keep server secrets on backend and use platform secure keychains for session tokens.' }
    ],
    bestPractices: [
      'Design generous tap areas (>= 44px) and readable contrast for outdoor mobile sunlight.',
      'Show instant optimistic feedback and retry buttons during poor connectivity.',
      'Test navigation back stacks, keyboard avoidance on forms, and empty states.'
    ],
    codeExamples: [
      {
        title: 'Resilient Navigation Stack + Manual Permission Fallback',
        language: 'javascript',
        code: `function resolveScannerMode(permissionStatus) {\n  if (permissionStatus === 'granted') return 'LIVE_CAMERA_QR';\n  if (permissionStatus === 'denied') return 'MANUAL_TOKEN_FALLBACK';\n  return 'REQUEST_PERMISSION_PROMPT';\n}\n\nconsole.log(resolveScannerMode('granted'));\nconsole.log(resolveScannerMode('denied'));`,
        lineByLine: [
          { lines: '1-5', explanation: 'Explicitly models every camera permission state so UI never strands the learner.' },
          { lines: '7-8', explanation: 'Verifies live camera path and graceful fallback when camera access is declined.' }
        ]
      }
    ]
  }
};

export function getVideoSourceMeta(course: CourseSeedBlueprint): {
  source: string;
  durationLabel: string;
  verified: boolean;
} {
  const isYoutube = (course.embedUrl || '').includes('youtube.com/embed');
  const docsHost = (() => {
    try {
      return new URL(course.docsUrl || course.videoUrl).hostname.replace(/^www\./, '');
    } catch {
      return 'Official Docs';
    }
  })();
  return {
    source: isYoutube ? `Embedded Tutorial + ${docsHost}` : docsHost,
    durationLabel: isYoutube ? 'Full Reference Tutorial (see player)' : 'External Official Guide',
    verified: true
  };
}

export function buildRichLessonContent(
  course: CourseSeedBlueprint,
  topic: { slug: string; title: string; summary: string; explanation: string },
  lessonIdx: number
): { structured: LessonStructuredContent; markdown: string } {
  const pack = DOMAIN_PACKS[course.code] || DOMAIN_PACKS['WEB-206'];
  const stageLabel = lessonIdx === 0 ? 'Foundations' : lessonIdx === 1 ? 'Core Practice' : 'Applied Engineering';

  const structured: LessonStructuredContent = {
    introduction: `${topic.title} is Lesson ${lessonIdx + 1} (${stageLabel}) of ${course.title} (${course.code}). ${topic.summary} Mastering this topic prepares you directly for the end-of-lesson quiz, the coding challenge, and the practical final project assigned upon course completion.`,
    objectives: [
      `Explain clearly what ${topic.title} is and why it matters in ${course.languageTag} engineering.`,
      `Apply the step-by-step workflow of ${topic.title} to solve practical exercises cleanly.`,
      `Recognize and fix common mistakes related to ${topic.title} before they reach production.`,
      ...course.objectives.slice(0, 1)
    ],
    background: pack.background,
    detailedExplanation: {
      whatItIs: `${topic.explanation.replace(/^#[^\n]*\n+/, '').trim()} In practice, ${topic.title} provides a disciplined building block inside ${course.category} so your code stays predictable and understandable.`,
      whyItMatters: `Skipping fundamentals around ${topic.title} leads to brittle, hard-to-debug software. Strong command of this concept improves correctness, maintainability, security, and performance across real ${course.languageTag} projects.`,
      howItWorks: `During execution, ${course.languageTag} processes instructions in clear stages: validating inputs and structure, executing the core rules described in "${topic.title}", and returning deterministic outputs you can test directly in the SmartLMS Playground.`,
      whereItIsUsed: `${pack.realWorldApps[lessonIdx % pack.realWorldApps.length]}. It also connects directly to upcoming coursework in ${course.code} and the capstone practical project.`
    },
    stepByStep: [
      { step: 1, title: 'Clarify the Goal & Inputs', detail: `Identify the exact problem "${topic.title}" solves, expected inputs, and success criteria before writing code.` },
      { step: 2, title: 'Inspect the Minimal Pattern', detail: `Review the starter snippet in the ${course.sandboxLang} playground and trace how each line transforms data or structure.` },
      { step: 3, title: 'Implement Incrementally', detail: 'Write the smallest working version first, run it, and verify real output before layering extra logic or styling.' },
      { step: 4, title: 'Test Edge Cases & Refine', detail: 'Test empty inputs, boundary values, and invalid cases; clean up names and structure using the best practices below.' },
      { step: 5, title: 'Lock Mastery via Quiz & Practice', detail: 'Complete the end-of-lesson quiz and generate AI practice questions targeting any concept that felt uncertain.' }
    ],
    terminology: pack.terminology,
    practicalExamples: [
      {
        title: `${stageLabel} Walkthrough: ${topic.title}`,
        scenario: `A team building a real ${course.category} portal needs to apply ${topic.title} cleanly without fragile hacks.`,
        walkthrough: `Start from the course pattern: break requirements into small verifiable units, apply ${topic.summary.toLowerCase()}, run sample inputs to confirm output, and document assumptions clearly for future teammates.`
      },
      {
        title: 'Debugging & Verification Scenario',
        scenario: `Unexpected output appears when testing edge inputs in ${course.languageTag}.`,
        walkthrough: `Isolate the failing line using printed/logged intermediate values, check the Common Mistakes checklist below, apply the targeted fix, and re-run both normal and edge-case tests.`
      }
    ],
    codeWalkthroughs: pack.codeExamples,
    realWorldApps: pack.realWorldApps,
    commonMistakes: pack.commonMistakes,
    bestPractices: pack.bestPractices,
    exercises: [
      {
        title: `Guided Challenge: ${topic.title}`,
        prompt: course.challengePrompt,
        hint: `Focus on producing output/markup matching "${course.expectedOutputContains}" and test incrementally in the Playground.`,
        expectedOutcome: `Working ${course.sandboxLang} solution verified in the output panel containing "${course.expectedOutputContains}".`
      },
      {
        title: 'Reflection & Extension Exercise',
        prompt: `Modify the example above to handle one extra edge case (such as empty input or an additional record) and explain in 2 sentences why your change improves reliability.`,
        hint: 'Ask the In-Lesson AI Tutor in "Hint Mode" if you get stuck — never hesitate to compare approaches.',
        expectedOutcome: 'Cleaner, safer version demonstrating deeper intuition beyond copying the starter code.'
      }
    ],
    summaryTakeaways: [
      `${topic.title}: ${topic.summary}`,
      `Apply ${pack.bestPractices[0]}`,
      `Watch out for: ${pack.commonMistakes[0].mistake}`,
      `Practice in the ${course.sandboxLang} playground and pass the lesson quiz before progressing to the next milestone.`
    ],
    practiceQuestions: [
      {
        question: `[Easy] In ${course.title}, what is the core purpose of "${topic.title}"?`,
        answer: topic.summary,
        difficulty: 'Easy'
      },
      {
        question: `[Medium] Explain one common mistake developers make with ${pack.terminology[0]?.term || topic.title} and how to fix it.`,
        answer: `Mistake: ${pack.commonMistakes[0].mistake} Fix: ${pack.commonMistakes[0].fix}`,
        difficulty: 'Medium'
      },
      {
        question: `[Difficult] How would you apply ${topic.title} in a real production setting such as ${pack.realWorldApps[0].toLowerCase()}?`,
        answer: `Follow a disciplined workflow: model clear inputs/contracts, apply ${pack.bestPractices[0].toLowerCase()}, handle edge cases safely, and verify behavior with repeatable tests.`,
        difficulty: 'Difficult'
      },
      {
        question: `[Advanced] Compare doing "${topic.title}" cleanly versus taking shortcuts. What long-term defects appear without best practices?`,
        answer: `Shortcuts introduce security bugs, fragility during updates, or scaling bottlenecks. Following "${pack.bestPractices[1] || pack.bestPractices[0]}" keeps the system testable, maintainable, and reliable at scale.`,
        difficulty: 'Advanced'
      }
    ]
  };

  const markdown = [
    `# ${topic.title}`,
    `## 1. Introduction\n${structured.introduction}`,
    `## 2. Learning Objectives\n${structured.objectives.map((o) => `- ${o}`).join('\n')}`,
    `## 3. Background & Fundamentals\n${structured.background}`,
    `## 4. Detailed Explanation\n- **What it is:** ${structured.detailedExplanation.whatItIs}\n- **Why it matters:** ${structured.detailedExplanation.whyItMatters}\n- **How it works:** ${structured.detailedExplanation.howItWorks}\n- **Where it is used:** ${structured.detailedExplanation.whereItIsUsed}`,
    `## 5. Step-by-Step Guide\n${structured.stepByStep.map((s) => `${s.step}. **${s.title}:** ${s.detail}`).join('\n')}`,
    `## 6. Key Terminology\n${structured.terminology.map((t) => `- **${t.term}:** ${t.definition}`).join('\n')}`,
    `## 7. Practical Code Example\n\`\`\`${pack.codeExamples[0]?.language || course.sandboxLang}\n${pack.codeExamples[0]?.code || ''}\n\`\`\``,
    `## 8. Common Mistakes & Fixes\n${structured.commonMistakes.map((m) => `- **Mistake:** ${m.mistake}\n  - **Fix:** ${m.fix}`).join('\n')}`,
    `## 9. Best Practices\n${structured.bestPractices.map((b) => `- ${b}`).join('\n')}`,
    `## 10. Real-World Applications\n${structured.realWorldApps.map((a) => `- ${a}`).join('\n')}`,
    `## 11. Summary & Key Takeaways\n${structured.summaryTakeaways.map((s) => `- ${s}`).join('\n')}`
  ].join('\n\n');

  return { structured, markdown };
}
