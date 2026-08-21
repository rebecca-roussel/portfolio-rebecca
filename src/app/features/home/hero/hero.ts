import { Component } from '@angular/core';

import { OrbitalScene } from './orbital-scene/orbital-scene';

@Component({
  selector: 'app-hero',
  imports: [OrbitalScene],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
})
export class Hero {}