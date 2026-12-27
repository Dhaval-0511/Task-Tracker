import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import '@fontsource-variable/inter'
import '../styles/premium.css'
export const dynamic = 'force-dynamic'
export const metadata = {
  title: 'MyLife Planner',
  description: 'Personal tasks, goals and reminders',
  robots: { index: false, follow: false },
}
export default function Root({ children }) {
  return (
    <html lang="en" data-bs-theme="dark">
      <body>{children}</body>
    </html>
  )
}
