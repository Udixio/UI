import { Component } from '@angular/core';
import { Components } from './components';
import { Exits } from './exits';

@Component({
  selector: 'app-root',
  imports: [Components, Exits],
  template: `
    <app-components />
    <app-exits />
  `,
})
export class App {}
