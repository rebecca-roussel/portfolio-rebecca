import { isPlatformBrowser } from '@angular/common';
import {
  AfterViewInit,
  Component,
  computed,
  inject,
  OnDestroy,
  PLATFORM_ID,
  signal,
} from '@angular/core';

interface PortfolioSection {
  id: string;
  number: string;
  label: string;
}

@Component({
  selector: 'app-section-nav',
  imports: [],
  templateUrl: './section-nav.html',
  styleUrl: './section-nav.scss',
})
export class SectionNav implements AfterViewInit, OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  private sectionElements: HTMLElement[] = [];
  private animationFrame: number | null = null;

  protected readonly sections: PortfolioSection[] = [
    {
      id: 'accueil',
      number: '01',
      label: 'Accueil',
    },
    {
      id: 'projets',
      number: '02',
      label: 'Projets',
    },
    {
      id: 'competences',
      number: '03',
      label: 'Compétences',
    },
    {
      id: 'a-propos',
      number: '04',
      label: 'À propos',
    },
    {
      id: 'contact',
      number: '05',
      label: 'Contact',
    },
  ];

  protected readonly activeSection = signal('accueil');

  protected readonly activeNumber = computed(() => {
    return this.sections.find((section) => section.id === this.activeSection())?.number ?? '01';
  });

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.sectionElements = this.sections
      .map((section) => document.getElementById(section.id))
      .filter((element): element is HTMLElement => element !== null);

    /*
     * On calcule immédiatement la bonne section.
     * Cela évite que le rail commence sur 02 au chargement.
     */
    this.updateActiveSection();

    window.addEventListener('scroll', this.handleViewportChange, {
      passive: true,
    });

    window.addEventListener('resize', this.handleViewportChange);
  }

  ngOnDestroy(): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    window.removeEventListener('scroll', this.handleViewportChange);
    window.removeEventListener('resize', this.handleViewportChange);

    if (this.animationFrame !== null) {
      cancelAnimationFrame(this.animationFrame);
    }
  }

  protected isActive(id: string): boolean {
    return this.activeSection() === id;
  }

  protected navigate(event: MouseEvent, id: string): void {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    event.preventDefault();

    const target = document.getElementById(id);

    if (!target) {
      return;
    }

    this.activeSection.set(id);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    target.scrollIntoView({
      behavior: reducedMotion ? 'auto' : 'smooth',
      block: 'start',
    });

    window.history.replaceState(null, '', `#${id}`);
  }

  private readonly handleViewportChange = (): void => {
    if (this.animationFrame !== null) {
      return;
    }

    this.animationFrame = requestAnimationFrame(() => {
      this.animationFrame = null;
      this.updateActiveSection();
    });
  };

  private updateActiveSection(): void {
    if (!this.sectionElements.length) {
      return;
    }

    /*
     * Tout en haut de la page :
     * l'accueil gagne toujours.
     */
    if (window.scrollY <= 8) {
      this.activeSection.set('accueil');
      return;
    }

    /*
     * Tout en bas :
     * on verrouille Contact.
     */
    const documentHeight = document.documentElement.scrollHeight;

    if (window.scrollY + window.innerHeight >= documentHeight - 4) {
      this.activeSection.set('contact');
      return;
    }

    /*
     * Ligne virtuelle placée à 38 % de la hauteur d'écran.
     *
     * La section dont le début a franchi cette ligne
     * devient la section active.
     *
     * C'est beaucoup plus stable qu'un IntersectionObserver
     * lorsque les sections font environ un viewport.
     */
    const referenceLine = window.innerHeight * 0.38;

    let activeId = this.sectionElements[0].id;

    for (const element of this.sectionElements) {
      const rect = element.getBoundingClientRect();

      if (rect.top <= referenceLine) {
        activeId = element.id;
      } else {
        break;
      }
    }

    this.activeSection.set(activeId);
  }
}
