// Content of the resume page. Edit here; the layout lives in pages/Resume.tsx.

export interface ResumeRole {
  title: string
  company: string
  place: string
  period: string
  // Bullets are plain text; the part in `highlight` (if any) is shown in bold.
  bullets: { text: string; highlight?: string }[]
}

export const PROFILE = {
  name: 'Bayu Suryadana',
  title: 'Senior Software Engineer',
  summary:
    'Software Engineer with 9+ years of experience building scalable backend systems and AI-powered customer service solutions. Experienced in AI model integration, OCR, prompt engineering, solution evaluation and cross-functional delivery, with a focus on improving operational efficiency and business outcomes.',
}

export const LINKS = [
  { label: 'Email', href: 'mailto:bayusuryadana@gmail.com' },
  { label: 'GitHub', href: 'https://github.com/bayusuryadana' },
  { label: 'Instagram', href: 'https://www.instagram.com/bayu.suryadana/' },
] as const

export const EXPERIENCE: ResumeRole[] = [
  {
    title: 'Senior Software Engineer',
    company: 'Agoda Services Pte Ltd',
    place: 'Singapore',
    period: 'March 2026 – Present',
    bullets: [
      { text: 'Enhance AI-powered image translation for customer emails and messages, so multilingual support agents can interpret customer-provided images.' },
      { text: 'Modernised communication services by removing deprecated endpoints, coordinating cross-team migrations and improving integration test reliability and reusability.' },
      { text: 'Improving operational monitoring and onboarding; currently supporting third-party AI tooling integration for customer service voice automation.' },
    ],
  },
  {
    title: 'Software Engineer',
    company: 'Agoda Services Pte Ltd',
    place: 'Singapore',
    period: 'April 2019 – March 2026',
    bullets: [
      { text: 'Developed and integrated an AI-powered image translation feature with real-time OCR and multilingual support, reducing conversation transfers and improving agent efficiency.', highlight: 'reducing conversation transfers' },
      { text: 'Enhanced customer service systems with AI models, implementing note summarisation and auto-suggestions; managed data collection, prompt design and performance evaluation.' },
      { text: 'Built an asynchronous messaging chat system to replace a third-party service, reducing subscription costs with minimal trade-off in handling time.', highlight: 'reducing subscription costs' },
    ],
  },
  {
    title: 'Software Engineer',
    company: 'Agoda Services Co Ltd',
    place: 'Bangkok, Thailand',
    period: 'May 2017 – March 2019',
    bullets: [
      { text: 'Built data science model-driven pre-caching services to improve search and booking performance.' },
      { text: 'Migrated deployment pipelines to Docker and Kubernetes, reducing deployment time by 50% while maintaining over 90% test stability.', highlight: 'reducing deployment time by 50%' },
      { text: 'Owned property search API integrations across availability, pricing, sorting and ranking services.' },
    ],
  },
]

export const EARLIER = 'Earlier: Application Engineer at Hitachi eBworx (2016–2017); Full-Stack Developer at Boox Technology Indonesia (2015–2016).'

export const SKILLS = [
  { group: 'AI / ML', accent: true, items: ['AI Integration', 'OCR', 'Prompt Engineering', 'Model Evaluation', 'Summarisation', 'Multilingual Translation'] },
  { group: 'Backend & Data', accent: false, items: ['Kotlin', 'Scala', 'Java', 'C#/.NET', 'Python', 'REST APIs', 'SQL', 'PostgreSQL', 'MS SQL'] },
  { group: 'Cloud-Native & Infrastructure', accent: false, items: ['Docker', 'Kubernetes', 'Kafka', 'RabbitMQ', 'Deployment Automation'] },
]

export const EDUCATION = {
  school: 'Universitas Indonesia (University of Indonesia)',
  degree: 'Bachelor of Computer Science, Information Systems',
  period: 'July 2016',
}
