import { forecastEducation, planForecastKey } from '../game/plan-forecast.js';
import type { Definition, State } from '../game/model.js';

export function educationCache(def: Definition, evaluate = forecastEducation) {
  let key: string | undefined;
  let result: ReturnType<typeof forecastEducation>;
  let revision = 0;
  return {
    get current() { return result; },
    get revision() { return revision; },
    invalidate() {
      key = undefined;
      result = undefined;
      revision++;
    },
    read(state: State) {
      if (state.active || state.life.recovery) return result;
      const current = planForecastKey(state);
      if (key !== current) {
        result = evaluate(def, state);
        key = current;
        revision++;
      }
      return result;
    },
  };
}
