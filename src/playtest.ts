import {world} from '../content/world.js';
import type {Keys} from '../content/world.js';
import {createGame} from './game.js';
import type {Active as DomainActive, Assignment as DomainAssignment, GameState as DomainState} from './game.js';

export const game = createGame<Keys>(world);
export type Active = DomainActive<Keys>;
export type Assignment = DomainAssignment<Keys>;
export type GameState = DomainState<Keys>;
