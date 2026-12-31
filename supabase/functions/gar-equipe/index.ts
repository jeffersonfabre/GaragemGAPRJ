// GaragemGAPRJ: acessos por usuário e senha, para quem entra sem e-mail.
// Só o administrador da garagem chama. A função confere isso aqui dentro, com a sessão de quem pediu.
import { createClient } from 'npm:@supabase/supabase-js@2'

const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false, autoRefreshToken: false } })
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' }
const FIM = '@garagemgaprj.invalid' // domínio que não existe e que nenhum outro sistema do projeto usa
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
    const b = await req.json(), email = String(b.email || '').toLowerCase()

    if (b.acao === 'criar') {
      const usuario = String(b.usuario || '').trim().toLowerCase(), nome = String(b.nome || '').trim(), papel = String(b.papel || '')
      exige(/^[a-z0-9][a-z0-9._-]{2,29}$/.test(usuario) && !/[._-]$|[._-]{2}/.test(usuario), 'O usuário precisa ter de 3 a 30 letras ou números, sem espaço. Pode usar ponto e traço no meio.')
      exige(nome.length >= 1 && nome.length <= 80, 'Informe o nome.')
      exige(['graduado', 'oficial', 'admin'].includes(papel), 'Escolha o perfil.')
      const senha = provisoria(), r = await sb.auth.admin.createUser({ email: usuario + FIM, password: senha, email_confirm: true, user_metadata: { nome, trocar_senha: true } })
      if (r.error) throw /already|exists/i.test(r.error.message + r.error.code) ? new Erro('Já existe um acesso com esse usuário. Escolha outro.') : r.error
      const m = await sb.from('gar_membros').insert({ email: usuario + FIM, nome, papel, user_id: r.data.user.id, criado_por: user!.email!.toLowerCase() })
      if (m.error) { await sb.auth.admin.deleteUser(r.data.user.id); throw m.error }
      return resp({ usuario, senha })
    }
    if (b.acao === 'senha') {
      const id = await daCasa(email); exige(id, 'Este acesso não foi criado pela garagem.')
      const senha = provisoria(), r = await sb.auth.admin.updateUserById(id!, { password: senha, user_metadata: { trocar_senha: true } })
      if (r.error) throw r.error
      return resp({ usuario: email.slice(0, -FIM.length), senha })
    }
    if (b.acao === 'remover') {
      exige(email !== user!.email!.toLowerCase(), 'Você não pode tirar o seu próprio acesso.')
      const id = await daCasa(email)
      const r = id ? await sb.auth.admin.deleteUser(id) : await sb.from('gar_membros').delete().eq('email', email) // apagar a conta leva o acesso junto
      if (r.error) throw r.error
      return resp({ ok: true })
    }
    throw new Erro('Ação desconhecida.')
  } catch (e) {
    if (e instanceof Erro) return resp({ erro: e.message })
    console.error('gar-equipe', (e as any)?.message || e)
    return resp({ erro: 'Não consegui completar. Tente de novo.' })
  }
})
