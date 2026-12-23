import { CalendarIcon, GoogleIcon } from '../icons'
import { tr } from '@/components/agenda/i18n'

export function Login() {
  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-[1.05fr_.95fr]">
      <section className="relative hidden overflow-hidden bg-[#132B6B] p-16 text-white lg:flex lg:flex-col">
        <div className="absolute -right-32 -top-32 h-96 w-96 rounded-full border-[70px] border-white/5" />
        <div className="absolute -bottom-44 -left-32 h-96 w-96 rounded-full border-[60px] border-sky-400/5" />
        <div className="flex items-center gap-3 font-semibold">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-white/10">
            <CalendarIcon />
          </div>
          {tr('AgendaIn')}
        </div>
        <div className="my-auto max-w-lg">
          <p className="mb-5 text-sm font-bold uppercase tracking-[0.2em] text-sky-300">
            {tr('Asisten Jadwal Tim')}
          </p>
          <h1 className="text-5xl font-bold leading-[1.15]">
            {tr('Agenda tertata.')}
            <br />
            {tr('Kegiatan selalu siap.')}
          </h1>
          <p className="mt-6 max-w-md leading-relaxed text-blue-100">
            Sistem penjadwalan terintegrasi Asisten Virtual Telegram untuk koordinasi agenda yang
            lebih cepat dan akurat.
          </p>
        </div>
        <p className="text-xs text-blue-300">Sistem agenda&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</p>
      </section>
      <section className="flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md">
          <div className="mb-9 lg:hidden">
            <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-[#1E3A8A] text-white">
              <CalendarIcon />
            </div>
            <p className="text-xs font-bold tracking-[0.18em] text-[#0088CC]">{tr('AGENDAIN')}</p>
          </div>
          <p className="mb-2 text-sm font-semibold text-[#0088CC]">{tr('Selamat datang,Di')}</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{tr('AgendaIn')}</h1>
          <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-500">
            Penjadwalan tim dan agenda pribadi untuk perusahaan Anda.
          </p>
          <a
            href="/api/auth/google"
            className="mt-8 flex w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-sm font-bold text-slate-700 shadow-sm transition hover:border-blue-200 hover:shadow-md"
          >
            <GoogleIcon />
            {tr('Masuk dengan Akun Google')}
          </a>
          <p className="mt-7 text-center text-xs leading-relaxed text-slate-400">
            {tr('Dengan masuk, Anda menyetujui kebijakan keamanan data.')}
          </p>
        </div>
      </section>
    </div>
  )
}
