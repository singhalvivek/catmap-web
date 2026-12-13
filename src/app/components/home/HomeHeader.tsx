// HomeHeader — slim home page masthead; links into the surfaces rather than a single CTA
import Link from "next/link";
import Wordmark from "@/app/components/Wordmark";
import ThemeToggle from "@/app/components/ThemeToggle";
import SiteMenu from "@/app/components/SiteMenu";

const NAV = [
  { label: "Past papers", href: "/cat-prep/pyq" },
  { label: "Practice", href: "/cat-prep/practice" },
  { label: "Syllabus", href: "/cat-prep" },
];

export default function HomeHeader() {
  return (
    <header className="site-header">
      <div className="ed-shell site-header__bar">
        <Wordmark />

        <nav className="nk-nav">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href} className="home-nav-link">
              {item.label}
            </Link>
          ))}
          <SiteMenu />
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
