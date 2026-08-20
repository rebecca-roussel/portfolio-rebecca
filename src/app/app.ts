import { Component } from '@angular/core';

import { Header } from './shared/header/header';
import { Hero } from './features/home/hero/hero';
import { EcorideShowcase } from './features/projects/ecoride-showcase/ecoride-showcase';
import { ProjectsGrid } from './features/projects/projects-grid/projects-grid';
import { SkillsShowcase } from './features/skills/skills-showcase/skills-showcase';
import { AboutShowcase } from './features/about/about-showcase/about-showcase';

@Component({
  selector: 'app-root',
  imports: [Header, Hero, EcorideShowcase, ProjectsGrid, SkillsShowcase, AboutShowcase],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}
