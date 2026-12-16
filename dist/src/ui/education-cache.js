import { forecastEducation, planForecastKey } from '../game/plan-forecast.js';
export function educationCache(def, evaluate = forecastEducation) {
    let key;
    let result;
    let revision = 0;
    return {
        get current() { return result; },
        get revision() { return revision; },
        invalidate() {
            key = undefined;
            result = undefined;
            revision++;
        },
        read(state) {
            if (state.active || state.life.recovery)
                return result;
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
