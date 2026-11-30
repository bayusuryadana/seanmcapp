import { ReactNode, useEffect } from "react"
import { Link as RouterLink } from "react-router-dom"
import { Box, Button, Chip, IconButton, Typography } from "@mui/material"
import ArrowBackIcon from "@mui/icons-material/ArrowBack"
import GitHubIcon from "@mui/icons-material/GitHub"
import InstagramIcon from "@mui/icons-material/Instagram"
import MailOutlineIcon from "@mui/icons-material/MailOutline"
import { EARLIER, EDUCATION, EXPERIENCE, LINKS, PROFILE, ResumeRole, SKILLS } from "../utils/resumeData.ts"

const MUTED = 'rgba(255,255,255,0.65)'
const ACCENT = '#82b1ff'

const glass = {
  borderRadius: 4,
  border: '1px solid rgba(255,255,255,0.12)',
  background: 'rgba(255,255,255,0.06)',
  backdropFilter: 'blur(12px)',
}

const blob = (color: string, sx: object) => ({
  position: 'absolute' as const,
  width: { xs: 260, sm: 420 },
  height: { xs: 260, sm: 420 },
  borderRadius: '50%',
  background: color,
  filter: 'blur(110px)',
  opacity: 0.45,
  pointerEvents: 'none' as const,
  ...sx,
})

const LINK_ICONS: Record<(typeof LINKS)[number]['label'], ReactNode> = {
  Email: <MailOutlineIcon />,
  GitHub: <GitHubIcon />,
  Instagram: <InstagramIcon />,
}

const SectionTitle = ({ children }: { children: ReactNode }) => (
  <Typography component="h2" sx={{ fontSize: '0.8rem', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase', color: ACCENT, mb: 2 }}>
    {children}
  </Typography>
)

const ContactLinks = () => (
  <Box sx={{ display: 'flex', gap: 1 }}>
    {LINKS.map((link) => (
      <IconButton
        key={link.label}
        component="a"
        href={link.href}
        aria-label={link.label}
        {...(link.href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
        sx={{ color: '#fff', border: '1px solid rgba(255,255,255,0.18)', '&:hover': { borderColor: ACCENT, color: ACCENT } }}
      >
        {LINK_ICONS[link.label]}
      </IconButton>
    ))}
  </Box>
)

// Bullet text with the outcome in bold.
const Bullet = ({ text, highlight }: ResumeRole['bullets'][number]) => {
  const at = highlight ? text.indexOf(highlight) : -1
  return (
    <Typography component="li" sx={{ color: MUTED, lineHeight: 1.65, mb: 0.75, fontSize: { xs: '0.9rem', sm: '0.95rem' } }}>
      {at < 0 ? text : (
        <>
          {text.slice(0, at)}
          <Box component="b" sx={{ color: '#fff' }}>{highlight}</Box>
          {text.slice(at + highlight!.length)}
        </>
      )}
    </Typography>
  )
}

const Role = ({ role }: { role: ResumeRole }) => (
  <Box component="article" sx={{ position: 'relative', pl: { xs: 3, sm: 4 }, pb: 3, '&:last-of-type': { pb: 0 } }}>
    <Box aria-hidden sx={{ position: 'absolute', left: 0, top: 8, width: 10, height: 10, ml: '-5px', borderRadius: '50%', bgcolor: ACCENT, boxShadow: `0 0 12px ${ACCENT}` }} />
    <Box sx={{ ...glass, p: { xs: 2, sm: 3 } }}>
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

export const Resume = () => {
  // Tab title for this page; restored when leaving it.
  useEffect(() => {
    const previous = document.title
    document.title = `${PROFILE.name} – Resume`
    return () => { document.title = previous }
  }, [])

  return (
  <Box
    component="main"
    sx={{
      position: 'relative',
      overflow: 'hidden',
      minHeight: '100dvh',
      color: '#fff',
      background: 'linear-gradient(160deg, #0b1020 0%, #151a3d 55%, #1d1650 100%)',
      py: { xs: 3, sm: 6 },
      px: 2,
    }}
  >
    <Box aria-hidden sx={blob('#5e35b1', { top: -120, left: -100 })} />
    <Box aria-hidden sx={blob('#0288d1', { bottom: -140, right: -100 })} />

    <Box sx={{ position: 'relative', maxWidth: 880, mx: 'auto' }}>
      <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />} sx={{ color: MUTED, mb: 3 }}>Back to home</Button>

      {/* Hero */}
      <Box component="header" sx={{ mb: { xs: 4, sm: 6 } }}>
        <Typography component="h1" sx={{ fontSize: { xs: '2.2rem', sm: '3.4rem' }, fontWeight: 300, letterSpacing: '-0.03em', lineHeight: 1.1 }}>
          {PROFILE.name}
        </Typography>
        <Typography sx={{ fontSize: { xs: '1.1rem', sm: '1.4rem' }, fontWeight: 600, mt: 1, color: ACCENT }}>{PROFILE.title}</Typography>
        <Typography sx={{ color: MUTED, mt: 2, maxWidth: 680, lineHeight: 1.7 }}>{PROFILE.summary}</Typography>
        <Box sx={{ mt: 3 }}><ContactLinks /></Box>
      </Box>

      {/* Experience */}
      <Box component="section" sx={{ mb: { xs: 4, sm: 6 } }}>
        <SectionTitle>Experience</SectionTitle>
        <Box sx={{ borderLeft: '1px solid rgba(255,255,255,0.18)', ml: '5px' }}>
          {EXPERIENCE.map((role) => <Role key={`${role.company}-${role.period}`} role={role} />)}
        </Box>
        <Typography sx={{ color: MUTED, fontSize: '0.85rem', mt: 2 }}>{EARLIER}</Typography>
      </Box>

      {/* Skills */}
      <Box component="section" sx={{ mb: { xs: 4, sm: 6 } }}>
        <SectionTitle>Skills</SectionTitle>
        <Box sx={{ display: 'grid', gap: 2 }}>
          {SKILLS.map((skill) => (
            <Box key={skill.group} sx={{ ...glass, p: 2.5 }}>
              <Typography component="h3" sx={{ fontWeight: 700, fontSize: '0.95rem', mb: 1.5 }}>{skill.group}</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {skill.items.map((item) => (
                  <Chip
                    key={item}
                    label={item}
                    size="small"
                    sx={skill.accent
                      ? { color: '#0b1020', bgcolor: ACCENT, fontWeight: 600 }
                      : { color: '#fff', bgcolor: 'rgba(255,255,255,0.10)' }}
                  />
                ))}
              </Box>
            </Box>
          ))}
        </Box>
      </Box>

      {/* Education */}
      <Box component="section" sx={{ mb: { xs: 4, sm: 6 } }}>
        <SectionTitle>Education</SectionTitle>
        <Box sx={{ ...glass, p: 2.5 }}>
          <Typography sx={{ fontWeight: 700 }}>{EDUCATION.school}</Typography>
          <Typography sx={{ color: MUTED, fontSize: '0.9rem' }}>{EDUCATION.degree} · {EDUCATION.period}</Typography>
        </Box>
      </Box>

      <Box component="footer" sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <ContactLinks />
        <Button component={RouterLink} to="/" startIcon={<ArrowBackIcon />} sx={{ color: MUTED }}>Back to home</Button>
      </Box>
    </Box>
  </Box>  )
}
