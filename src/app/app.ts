import { Component } from '@angular/core';

import { Header } from './shared/header/header';
import { SectionNav } from './shared/section-nav/section-nav';

import { Hero } from './features/home/hero/hero';

import { EcorideShowcase } from './features/projects/ecoride-showcase/ecoride-showcase';
import { ProjectsGrid } from './features/projects/projects-grid/projects-grid';

import { SkillsShowcase } from './features/skills/skills-showcase/skills-showcase';

import { AboutShowcase } from './features/about/about-showcase/about-showcase';

import { ContactShowcase } from './features/contact/contact-showcase/contact-showcase';

@Component({
  selector: 'app-root',
  imports: [
    Header,
    SectionNav,
    Hero,
    EcorideShowcase,
    ProjectsGrid,
    SkillsShowcase,
    AboutShowcase,
    ContactShowcase,
  ],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
