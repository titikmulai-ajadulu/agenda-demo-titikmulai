import AgendaApp from '@/components/AgendaApp'
import { seedState } from '@/demo/seed'

export default function HomePage() {
  // Demo: langsung masuk sebagai pengguna contoh (tanpa login Google / Telegram).
  const data = seedState()
  return (
    <AgendaApp
      isAuthenticated
      telegramBotUsername="AgendaIn_Bot"
      initialProfile={data.profile}
      initialSchedules={data.schedules}
      initialInvitations={data.invitations}
      initialWorkspaces={data.workspaces}
      initialActivityLogs={data.logs}
      initialNotifications={data.notifications}
    />
  )
}
