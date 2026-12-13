// HomeHeader — slim home page masthead; links into the surfaces rather than a single CTA
import Wordmark from "@/app/components/Wordmark";
import ThemeToggle from "@/app/components/ThemeToggle";
import SiteMenu from "@/app/components/SiteMenu";
import SiteLinks from "@/app/components/SiteLinks";

export default function HomeHeader() {
  return (
    <header className="site-header">
      <div className="ed-shell site-header__bar">
        <Wordmark />

        <div className="nk-nav">
          <SiteLinks />
          <SiteMenu />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
