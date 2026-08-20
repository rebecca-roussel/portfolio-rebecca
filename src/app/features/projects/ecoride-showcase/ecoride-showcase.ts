import { afterNextRender, Component, DestroyRef, ElementRef, inject } from '@angular/core';

@Component({
  selector: 'app-ecoride-showcase',
  imports: [],
  templateUrl: './ecoride-showcase.html',
  styleUrl: './ecoride-showcase.scss',
})
export class EcorideShowcase {
  private readonly host: ElementRef<HTMLElement> = inject(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    afterNextRender(() => {
      const section = this.host.nativeElement.querySelector<HTMLElement>('.project');

      if (!section) {
        return;
      }

      section.classList.add('reveal-ready');

      if (typeof IntersectionObserver === 'undefined') {
        section.classList.add('is-visible');
        return;
      }

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            requestAnimationFrame(() => {
              requestAnimationFrame(() => {
                section.classList.add('is-visible');
              });
            });

            return;
          }

          section.classList.remove('is-visible');
        },
        {
          threshold: 0.22,
          rootMargin: '0px 0px -8% 0px',
        },
      );

      observer.observe(section);

      this.destroyRef.onDestroy(() => {
        observer.disconnect();
      });
    });
  }

  protected tiltLaptop(event: PointerEvent): void {
    if (event.pointerType !== 'mouse') {
      return;
    }

    const laptop = event.currentTarget as HTMLElement;
    const rect = laptop.getBoundingClientRect();

    const horizontalPosition = (event.clientX - rect.left) / rect.width - 0.5;

    const verticalPosition = (event.clientY - rect.top) / rect.height - 0.5;

    const rotateY = horizontalPosition * 2.4;
    const rotateX = verticalPosition * -2.4;

    laptop.style.setProperty('--tilt-x', `${rotateX}deg`);
    laptop.style.setProperty('--tilt-y', `${rotateY}deg`);
  }

  protected resetLaptopTilt(event: PointerEvent): void {
    const laptop = event.currentTarget as HTMLElement;

    laptop.style.setProperty('--tilt-x', '0deg');
    laptop.style.setProperty('--tilt-y', '0deg');
  }
}
