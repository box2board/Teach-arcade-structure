import Link from 'next/link';
import { signOut } from './actions';

const navigation = [
  { label: 'Overview', href: '/' },
  { label: 'Work board', href: '/#tasks' },
  { label: 'Feature availability', href: '/availability' },
  { label: 'Image library', href: '/images' },
  { label: 'Project areas', href: '/#projects' },
  { label: 'Connections', href: '/connections' },
];

export default function HqFrame({ current, children }) {
  return <div className="hq-frame hq-arcade">
    <a className="hq-skip" href="#hq-main">Skip to content</a>
    <aside className="hq-sidebar">
      <Link href="/" className="hq-brand">
        <span className="hq-brand-mark" aria-hidden="true">TA</span>
        <span><small>Teach Arcade</small><strong>Development HQ</strong></span>
      </Link>
      <nav aria-label="Development HQ" className="hq-nav">
        {navigation.map(({ label, href }) => <Link key={href} href={href}
          aria-current={href === current ? 'page' : undefined}>{label}</Link>)}
      </nav>
      <div className="hq-account">
        <span>Administrator</span>
        <form action={signOut}><button type="submit">Sign out</button></form>
      </div>
    </aside>
    <main id="hq-main" className="hq-main" tabIndex={-1}>{children}</main>
  </div>;
}
