import type { DemoScenario } from "@/types/brief";

export const JUDGE_DEMO_CREDENTIALS = {
  email: "judge-demo@briefreadyx.app",
  password: "JudgeDemo2026!",
  label: "Hackathon Judge Demo Account",
} as const;

export const DEMO_SCENARIOS_FALLBACK: DemoScenario[] = [
  {
    id: "scenario-1-ecommerce",
    number: 1,
    title: "E-Commerce Website Development",
    project_name: "UrbanVibe Clothing Store",
    category: "E-Commerce & Marketplace",
    difficulty: "Beginner",
    summary:
      "Extract core shopping workflows while catching missing payment gateway, shipping, and mobile specs inside a 30-day / ₹80,000 brief.",
    testing_purpose: [
      "Extract clear requirements.",
      "Identify missing payment and delivery details.",
      "Verify extracted requirements against original client statements.",
      "Generate clarification questions.",
      "Create a structured project blueprint.",
    ],
    raw_request:
      "Hi, I want to build an online shopping website for my clothing brand UrbanVibe. Customers should be able to browse clothes, search products, add items to their cart and place orders. I want a modern and clean design that works well on mobile phones. We need to launch within 30 days. My budget is around ₹80,000. I also want customers to receive order confirmation after purchasing.",
    additional_context:
      "Clothing D2C storefront; test payment/delivery clarification and 30-day blueprint generation.",
  },
  {
    id: "scenario-2-restaurant",
    number: 2,
    title: "Restaurant Website with Unclear Requirements",
    project_name: "SpiceRoute Restaurant Portal",
    category: "Web Application",
    difficulty: "Intermediate",
    summary:
      "Expose vague adjectives ('premium', 'attractive', 'soon'), optional scope ('maybe table booking'), and missing budget/deadline details.",
    testing_purpose: [
      "Detect vague words such as premium, attractive and soon.",
      "Identify missing budget, deadline and technical requirements.",
      "Separate confirmed requirements from assumptions.",
      "Generate prioritised clarification questions.",
      "Show how unanswered questions affect project planning.",
    ],
    raw_request:
      "I need a website for my restaurant. It should look premium and attractive. Customers should be able to see our food menu and order online. Maybe we can add table booking also. I want something similar to popular food apps but not too complicated. It should be ready as soon as possible. We have a limited budget, so please suggest what is necessary.",
    additional_context:
      "Hospitality / restaurant ordering brief with ambiguous timeline and tentative table booking.",
  },
  {
    id: "scenario-3-conflicting",
    number: 3,
    title: "Conflicting Project Requirements",
    project_name: "EduPulse Institute LMS",
    category: "SaaS Web Application",
    difficulty: "Advanced",
    summary:
      "Detect extreme scope-budget-timeline conflicts (Web + Android + Live Video + 10,000 students in 15 days for ₹25,000).",
    testing_purpose: [
      "Detect potential conflicts between project scope, timeline and budget.",
      "Identify technical and operational uncertainties.",
      "Highlight requirements that need client confirmation.",
      "Prioritise clarification questions based on project impact.",
      "Generate a realistic project blueprint without presenting assumptions as confirmed facts.",
    ],
    raw_request:
      "We need a complete online learning platform for our institute. Students should register, log in, access recorded lectures, download study materials and take online tests. We need an Android application and a website. The entire project should be completed within 15 days. Our budget is ₹25,000. We also want live video classes, payment integration, student progress tracking and an admin dashboard. The platform must support at least 10,000 students.",
    additional_context:
      "EdTech platform brief with severe 15-day / ₹25,000 feasibility conflict across live video + Android + 10k scale.",
  },
  {
    id: "scenario-4-change-request",
    number: 4,
    title: "Complete Project with Change Request",
    project_name: "Forma Architecture Studio",
    category: "Web Application",
    difficulty: "Advanced",
    summary:
      "Track initial portfolio brief plus mid-discussion 3D viewer & client dashboard additions while trying to hold 25 days and ₹60,000.",
    testing_purpose: [
      "Extract and verify the original requirements.",
      "Identify newly introduced requirements.",
      "Detect scope changes and their possible impact.",
      "Generate clarification questions.",
      "Update the project blueprint with clearly identified changes.",
      "Organise tasks, phases, dependencies and milestones.",
    ],
    raw_request:
      "We want a portfolio website for our architecture studio. It should have a homepage, about section, project gallery, individual project pages, contact form and an admin panel to upload new projects. The design should be minimal and responsive. We need it in 25 days with a budget of ₹60,000.\n\nAfter discussing the project, we also want to add a 3D interactive building viewer, an animation-heavy landing page and a client login dashboard. We would prefer to keep the original deadline and budget.",
    additional_context:
      "Phase-1 portfolio plus post-discussion scope change request (3D viewer + client login dashboard on locked budget/deadline).",
  },
];
