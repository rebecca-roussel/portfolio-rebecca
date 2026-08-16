import { Component } from '@angular/core';

import { Header } from './shared/header/header';
import { Hero } from './features/home/hero/hero';

@Component({
  selector: 'app-root',
  imports: [Header, Hero],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {}