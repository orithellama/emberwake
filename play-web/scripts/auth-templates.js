// Supabase Auth templates. Only the two passwordless emails are sent by the
// game. Preserve the provider's action URL on other account management mail.
import {readFileSync} from 'node:fs'

export function authTemplates(){
  const signin=readFileSync(new URL('../online/email/signin.html',import.meta.url),'utf8')
  const config={}
  function add(name,subject,content){
    config['mailer_subjects_'+name]=subject
    config['mailer_templates_'+name+'_content']=content
  }
  add('magic_link','Your Emberwake sign-in code',signin)
  add('confirmation','Welcome to Emberwake · Confirm your email',signin
    .replace('Your sign-in code','Welcome to Emberwake')
    .replace('Enter this code in Emberwake to sign in or create your account.','Enter this code in the game to confirm your email and start your adventure.'))
  const heading=signin.indexOf('<h1')
  const end=signin.indexOf('</td>\n          </tr>\n          <tr>\n            <td align="center" bgcolor="#281d36"',heading)
  if(heading<0||end<0)throw Error('Missing Emberwake email layout.')
  function account(name,title,copy,button){
    const header=signin.slice(0,heading).replace('Sign in to Emberwake',title)
      .replace('Your Emberwake sign-in code expires in 10 minutes. Keep it private.',title)
    const footer=signin.slice(end).replace('Never share your code or link, even with Emberwake staff.<br>If you didn’t request this email, you can ignore it.',
      'Keep your account safe. Never share sign-in codes or links with anyone.')
    const action=button?'<a href="{{ .ConfirmationURL }}" style="display:inline-block;padding:14px 22px;background:#ffc463;color:#402037;font-weight:bold;border-radius:6px;text-decoration:none;">'+button+'</a>':''
    add(name,'Emberwake · '+title,header+
      '<h1 class="title" style="font-size:27px;color:#fff2d6;">'+title+'</h1>'+
      '<p style="font-size:16px;line-height:24px;color:#e3d4eb;">'+copy+'</p>'+action+footer)
  }
  account('reauthentication','Confirm it’s you','Enter this code to continue. It expires in 10 minutes.<br><strong style="font-size:28px;color:#ffda79;">{{ .Token }}</strong>')
  account('invite','You’re invited to Emberwake','Your journey starts in Bloomreach. Accept this invitation to confirm your email.','Accept invitation')
  account('recovery','Account recovery','Follow this link to recover your account. If you didn’t request this change, ignore this email.','Recover account')
  account('email_change','Confirm your email change','Only confirm if you asked to change the email address on your Emberwake account.','Confirm change')
  for(const [name,title] of Object.entries({
    password_changed:'Your password changed',
    email_changed:'Your email address changed',
    phone_changed:'Your phone number changed',
    mfa_factor_enrolled:'A verification method was added',
    mfa_factor_unenrolled:'A verification method was removed',
    identity_linked:'A sign-in method was connected',
    identity_unlinked:'A sign-in method was disconnected'
  }))account(name+'_notification',title,'This change was made to your Emberwake account. If this wasn’t you, secure your email account and contact the game operator immediately.')
  return config
}
