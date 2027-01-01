// GaragemGAPRJ: acessos por usuário e senha, para quem entra sem e-mail.
// Só o administrador da garagem chama. A função confere isso aqui dentro, com a sessão de quem pediu.
import { createClient } from 'npm:@supabase/supabase-js@2'
import nodemailer from 'npm:nodemailer@6.9.16'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
// O histórico precisa saber qual administrador pediu: o banco só aceita este aviso de quem tem a chave de serviço.
const emNomeDe = (quem: string) => createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false }, global: { headers: { 'x-gar-quem': quem } } })
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const FIM = '@garagemgaprj.invalid' // domínio que não existe e que nenhum outro sistema do projeto usa
// Quem entra com o próprio e-mail também ganha uma conta só da garagem: ana@x.com vira ana=x.com@garagemgaprj.invalid.
// Assim o administrador daqui cria e troca a senha sem tocar na conta que a pessoa tenha em outro sistema.
const interno = (u: string) => u.replace('@', '=') + FIM
const visivel = (e: string) => { const u = e.slice(0, -FIM.length), i = u.lastIndexOf('='); return i < 0 ? u : u.slice(0, i) + '@' + u.slice(i + 1) }
// E-mail automático, de graça. Os segredos ficam no painel do Supabase, nunca aqui:
// Resend: GAR_RESEND_CHAVE e GAR_RESEND_DE, um endereço do domínio verificado lá (sem domínio próprio, o Resend só envia ao dono da conta).
// Gmail, para quem não tem domínio: GAR_EMAIL e GAR_EMAIL_SENHA (senha de app). Com os dois, vale o Resend e o Gmail fica de reserva.
// Sem nenhum, não envia nada e o site oferece o botão. Nunca derruba a criação da senha.
async function peloResend(chave: string, de: string, para: string, subject: string, text: string) {
  const r = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(5000), headers: { Authorization: 'Bearer ' + chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: `GaragemGAPRJ <${de}>`, to: [para], subject, text }) })
  if (!r.ok) throw new Error('resend ' + r.status + ' ' + ((await r.json().catch(() => null))?.name || ''))
}
async function peloGmail(user: string, pass: string, para: string, subject: string, text: string) {
  const t = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass }, connectionTimeout: 4000, greetingTimeout: 4000, socketTimeout: 6000 })
  await t.sendMail({ from: { name: 'GaragemGAPRJ', address: user }, to: { name: '', address: para }, subject, text })
}
async function avisa(para: string, nome: string, senha: string) {
  if (!para.includes('@')) return {}
  const env = (n: string) => (Deno.env.get(n) || '').trim(), chave = env('GAR_RESEND_CHAVE'), de = env('GAR_RESEND_DE'), user = env('GAR_EMAIL'), pass = env('GAR_EMAIL_SENHA').replace(/\s/g, '')
  const assunto = 'Seu acesso ao GaragemGAPRJ', texto = `${nome}, este é o seu acesso ao GaragemGAPRJ, o controle de viaturas do GAP-RJ.\n\nEndereço: https://garagemgaprj.vercel.app\nUsuário: ${para}\nSenha provisória: ${senha}\n\nNa primeira entrada, o site pede para você criar a sua senha. Depois, para trocar, toque nas suas iniciais, no alto da tela, e em Trocar a senha.`
  const meios = [...(chave && de ? [() => peloResend(chave, de, para, assunto, texto)] : []), ...(user && pass ? [() => peloGmail(user, pass, para, assunto, texto)] : [])]
  if (!meios.length) return {}
  for (const envia of meios) try { await envia(); return { email: 'enviado' } } catch (e) { console.error('gar-equipe email', (e as any)?.code || (e as any)?.message) }
  return { email: 'falhou' }
}
class Erro extends Error {}
const exige = (ok: unknown, m: string) => { if (!ok) throw new Erro(m) }

// Fácil de ditar: sem 0, o, 1, l, i. Tem maiúscula, minúscula, número e sinal para passar em qualquer regra de senha.
function provisoria() {
  const letras = 'abcdefghjkmnpqrstuvwxyz', todas = letras + '23456789'
  const sorteia = (n: number, de: string) => { let s = ''; while (s.length < n) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < 256 - (256 % de.length) && s.length < n) s += de[b % de.length]; return s }
  return 'Gap-' + sorteia(4, todas) + '-' + sorteia(3, todas) + sorteia(1, '23456789')
}
// Só mexe em conta criada por esta garagem: nunca na conta que a pessoa usa em outro sistema.
async function daCasa(email: string) {
  exige(email.endsWith(FIM), 'Esta pessoa entra com a própria conta. A senha dela não é cuidada aqui.')
  const { data, error } = await sb.from('gar_membros').select('user_id').eq('email', email).maybeSingle()
  if (error) throw error
  exige(data, 'Este acesso não existe mais.')
  if (!data!.user_id) return null
  const u = await sb.auth.admin.getUserById(data!.user_id)
  exige(u.data.user?.email === email, 'Este acesso não foi criado pela garagem.')
  return data!.user_id as string
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  const resp = (o: unknown) => new Response(JSON.stringify(o), { headers: { ...CORS, 'Content-Type': 'application/json' } })
  try {
    const { data: { user } } = await sb.auth.getUser((req.headers.get('Authorization') || '').replace(/^Bearer /, ''))
    exige(user?.email, 'Entre de novo na sua conta.')
    const eu = await sb.from('gar_membros').select('papel').eq('email', user!.email!.toLowerCase()).maybeSingle()
    if (eu.error) throw eu.error
    exige(eu.data?.papel === 'admin', 'Só o administrador muda os acessos.')
    const dele = emNomeDe(user!.email!.toLowerCase())
    const b = await req.json(), email = String(b.email || '').toLowerCase()

    if (b.acao === 'criar') {
      const usuario = String(b.usuario || '').trim().toLowerCase(), nome = String(b.nome || '').trim(), papel = String(b.papel || ''), celular = String(b.celular || '') || null
      if (usuario.includes('@')) {
        exige(usuario.length <= 200 && /^[a-z0-9][a-z0-9._+-]*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(usuario) && !usuario.endsWith('.invalid'), 'Confira o e-mail.')
        const ja = await sb.from('gar_membros').select('email').eq('email', usuario).maybeSingle()
        if (ja.error) throw ja.error
        exige(!ja.data, 'Este e-mail já está incluído. Toque no nome da pessoa, em Acessos, e crie a senha provisória.')
      } else exige(/^[a-z0-9][a-z0-9._-]{2,29}$/.test(usuario) && !/[._-]$|[._-]{2}/.test(usuario), 'O usuário precisa ter de 3 a 30 letras ou números, sem espaço. Pode usar ponto e traço no meio.')
      exige(nome.length >= 1 && nome.length <= 80, 'Informe o nome.')
      exige(!celular || /^[1-9]{2}9[0-9]{8}$/.test(celular), 'Confira o celular.')
      exige(['graduado', 'oficial', 'admin'].includes(papel), 'Escolha o perfil.')
      const senha = provisoria(), r = await sb.auth.admin.createUser({ email: interno(usuario), password: senha, email_confirm: true, user_metadata: { nome, trocar_senha: true } })
      if (r.error) throw /already|exists/i.test(r.error.message + r.error.code) ? new Erro('Já existe um acesso com esse usuário. Escolha outro.') : r.error
      const m = await dele.from('gar_membros').insert({ email: interno(usuario), nome, papel, celular, user_id: r.data.user.id, criado_por: user!.email!.toLowerCase() })
      if (m.error) { await sb.auth.admin.deleteUser(r.data.user.id); throw m.error }
      return resp({ usuario, senha, ...await avisa(usuario, nome, senha) })
    }
    // Pessoa incluída pelo e-mail, que entraria com a conta própria: passa a entrar com o mesmo e-mail e uma senha só da garagem.
    if (b.acao === 'converter') {
      exige(email !== user!.email!.toLowerCase(), 'Você já entra com a sua própria conta.')
      exige(!email.endsWith(FIM), 'Esta pessoa já tem senha da garagem.')
      const p = await sb.from('gar_membros').select('nome').eq('email', email).maybeSingle()
      if (p.error) throw p.error
      exige(p.data, 'Este acesso não existe mais.')
      const senha = provisoria(), r = await sb.auth.admin.createUser({ email: interno(email), password: senha, email_confirm: true, user_metadata: { nome: p.data!.nome, trocar_senha: true } })
      if (r.error) throw /already|exists/i.test(r.error.message + r.error.code) ? new Erro('Já existe um acesso com esse e-mail.') : r.error
      const m = await dele.from('gar_membros').update({ email: interno(email), user_id: r.data.user.id }).eq('email', email).select('email')
      if (m.error || !m.data.length) { await sb.auth.admin.deleteUser(r.data.user.id); throw m.error || new Erro('Este acesso não existe mais.') }
      return resp({ usuario: email, senha, ...await avisa(email, p.data!.nome, senha) })
    }
    if (b.acao === 'senha') {
      const id = await daCasa(email); exige(id, 'Este acesso não foi criado pela garagem.')
      const h = await dele.rpc('gar_anota_senha', { p_email: email }) // antes de trocar: sem anotação, não troca
      if (h.error) throw h.error
      const senha = provisoria(), r = await sb.auth.admin.updateUserById(id!, { password: senha, user_metadata: { trocar_senha: true } })
      if (r.error) throw r.error
      const p = await sb.from('gar_membros').select('nome').eq('email', email).maybeSingle()
      return resp({ usuario: visivel(email), senha, ...await avisa(visivel(email), p.data?.nome || '', senha) })
    }
    if (b.acao === 'remover') {
      exige(email !== user!.email!.toLowerCase(), 'Você não pode tirar o seu próprio acesso.')
      const id = await daCasa(email)
      // Primeiro o acesso, para o histórico saber quem tirou; depois a conta. Se a conta não sair, o acesso volta.
      const r = await dele.from('gar_membros').delete().eq('email', email).select()
      if (r.error) throw r.error
      if (id) {
        const c = await sb.auth.admin.deleteUser(id)
        if (c.error) { if (r.data[0]) await dele.from('gar_membros').insert(r.data[0]); throw c.error }
      }
      return resp({ ok: true })
    }
    throw new Erro('Ação desconhecida.')
  } catch (e) {
    if (e instanceof Erro) return resp({ erro: e.message })
    console.error('gar-equipe', (e as any)?.message || e)
    return resp({ erro: 'Não consegui completar. Tente de novo.' })
  }
})
