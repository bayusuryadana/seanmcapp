import { useEffect, type ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Box, Button, Chip, IconButton, Typography } from '@mui/material'
import ArrowBackIcon from '@mui/icons-material/ArrowBack'
import GitHubIcon from '@mui/icons-material/GitHub'
import InstagramIcon from '@mui/icons-material/Instagram'
import MailOutlineIcon from '@mui/icons-material/MailOutline'
import resume from './resume.json'

type Role = (typeof resume.experience)[number]

const MUTED = 'rgba(255,255,255,0.65)'
const ACCENT = '#82b1ff'
const ICONS: Record<string, ReactNode> = { Email: <MailOutlineIcon />, GitHub: <GitHubIcon />, Instagram: <InstagramIcon /> }

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" sx={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: ACCENT, mb: 2 }}>{children}</Typography>
)

const ContactLinks = () => (
  <Box sx={{ display: 'flex', gap: 1 }}>
    {resume.links.map((link) => (
      <IconButton
        key={link.label} component="a" href={link.href} aria-label={link.label}
        {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        sx={{ color: '#fff', border: '1px solid rgba(255,255,255,0.18)', '&:hover': { borderColor: ACCENT, color: ACCENT } }}
      >
        {ICONS[link.label]}
      </IconButton>
    ))}
  </Box>
)

// Bullet text with the outcome in bold.
const Bullet = ({ text, highlight }: { text: string; highlight?: string }) => {
  const at = highlight ? text.indexOf(highlight) : -1
  return (
    <Typography component="li" sx={{ color: MUTED, lineHeight: 1.65, mb: 0.75, fontSize: { xs: '0.9rem', sm: '0.95rem' } }}>
      {at < 0 ? text : <>{text.slice(0, at)}<Box component="b" sx={{ color: '#fff' }}>{highlight}</Box>{text.slice(at + highlight!.length)}</>}
    </Typography>
  )
}

const RoleCard = ({ role }: { role: Role }) => (
  <Box component="article" sx={{ position: 'relative', pl: { xs: 3, sm: 4 }, pb: 3, '&:last-of-type': { pb: 0 } }}>
    <Box aria-hidden sx={{ position: 'absolute', left: 0, top: 8, width: 10, height: 10, ml: '-5px', borderRadius: '50%', bgcolor: ACCENT, boxShadow: `0 0 12px ${ACCENT}` }} />
    <Box className="glass" sx={{ p: { xs: 2, sm: 3 } }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 2, mb: 1.5 }}>
        <Typography component="h3" sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{role.title}</Typography>
        <Typography sx={{ color: MUTED, fontSize: '0.85rem', fontVariantNumeric: 'tabular-nums' }}>{role.period}</Typography>
      </Box>
      <Typography sx={{ color: ACCENT, fontSize: '0.9rem', mb: 1.5 }}>{role.company} · {role.place}</Typography>
      <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
        {role.bullets.map((bullet) => <Bullet key={bullet.text} {...bullet} />)}
      </Box>
    </Box>
  </Box>
)

const Back = () => <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />} sx={{ color: MUTED }}>Back to home</Button>
const section = { mb: { xs: 4, sm: 6 } }

export const ResumePage = () => {
  // Tab title for this page; restored when leaving it.
  useEffect(() => {
    const previous = document.title
    document.title = `${resume.profile.name} – Resume`
    return () => { document.title = previous }
  }, [])

  return (
    <Box component="main" className="hero" sx={{ py: { xs: 3, sm: 6 }, px: 2 }}>
      <Box sx={{ maxWidth: 880, mx: 'auto' }}>
        <Box sx={{ mb: 3 }}><Back /></Box>
        <Box component="header" sx={section}>
          <Typography component="h1" sx={{ fontSize: { xs: '2.2rem', sm: '3.4rem' }, fontWeight: 300, letterSpacing: '-0.03em', lineHeight: 1.1 }}>{resume.profile.name}</Typography>
          <Typography sx={{ fontSize: { xs: '1.1rem', sm: '1.4rem' }, fontWeight: 600, mt: 1, color: ACCENT }}>{resume.profile.title}</Typography>
          <Typography sx={{ color: MUTED, mt: 2, maxWidth: 680, lineHeight: 1.7 }}>{resume.profile.summary}</Typography>
          <Box sx={{ mt: 3 }}><ContactLinks /></Box>
        </Box>

        <Box component="section" sx={section}>
          <SectionTitle>Experience</SectionTitle>
          <Box sx={{ borderLeft: '1px solid rgba(255,255,255,0.18)', ml: '5px' }}>
            {resume.experience.map((role) => <RoleCard key={`${role.company}-${role.period}`} role={role} />)}
          </Box>
          <Typography sx={{ color: MUTED, fontSize: '0.85rem', mt: 2 }}>{resume.earlier}</Typography>
        </Box>

        <Box component="section" sx={section}>
          <SectionTitle>Skills</SectionTitle>
          <Box sx={{ display: 'grid', gap: 2 }}>
            {resume.skills.map((skill) => (
              <Box key={skill.group} className="glass" sx={{ p: 2.5 }}>
                <Typography component="h3" sx={{ fontWeight: 700, fontSize: '0.95rem', mb: 1.5 }}>{skill.group}</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {skill.items.map((item) => (
                    <Chip key={item} label={item} size="small" sx={skill.accent ? { color: '#0b1020', bgcolor: ACCENT, fontWeight: 600 } : { color: '#fff', bgcolor: 'rgba(255,255,255,0.10)' }} />
                  ))}
                </Box>
              </Box>
            ))}
          </Box>
        </Box>

        <Box component="section" sx={section}>
          <SectionTitle>Education</SectionTitle>
          <Box className="glass" sx={{ p: 2.5 }}>
            <Typography sx={{ fontWeight: 700 }}>{resume.education.school}</Typography>
            <Typography sx={{ color: MUTED, fontSize: '0.9rem' }}>{resume.education.degree} · {resume.education.period}</Typography>
          </Box>
        </Box>

        <Box component="footer" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <ContactLinks />
          <Back />
        </Box>
      </Box>
    </Box>
  )
}
