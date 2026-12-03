import ActivityCard from './ActivityCard';
import TravelConnector from './TravelConnector';
import CoverImage from './ui/CoverImage';
import { formatDate, formatINR } from '../utils/formatters';

const num = (x) => Number(x) || 0;
const NOT_A_LANDMARK = /food|restaurant|dining|cafe|meal|stay|hotel|accommodation|transit|transport|travel/i;

export default function DaySection({ day, destination = '', travelers = 1, stay = 0 }) {
  const activities = day.activities || [];
  const spend = activities.reduce((s, a) => s + num(a.estimated_cost_inr ?? a.estimated_cost), 0);
  const travel = activities.reduce((s, a) => s + num(a.travel?.cost_inr), 0);
  const km = activities.reduce((s, a) => s + num(a.travel?.distance_km), 0);

  // the day's banner uses the first real sight of the day (falls back to the destination photo)
  const sights = activities.filter((a) => !NOT_A_LANDMARK.test(a.category || ''));
  const lead = sights[0];
  const lookupFor = (a) => ({ q: a.name, kind: 'place', exclude: destination, city: destination });

  return (
    <section className="rounded-3xl overflow-hidden border border-slate-200 bg-white shadow-glass">
      <header className="relative text-white overflow-hidden bg-primary">
        <div className="absolute inset-0">
          <CoverImage
            lookup={lead && destination ? lookupFor(lead) : null}
            fallbackLookup={destination ? { q: destination, kind: 'city' } : null}
            alt={`Day ${day.day_number}`} seed={`day-${day.day_number}-${destination}`} showTag={false} className="w-full h-full"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-primary via-primary/75 to-primary/30" aria-hidden="true" />

        <div className="relative z-10 p-5 sm:p-6 pt-24 sm:pt-32">
          <div className="flex items-start gap-4">
            <div className="w-14 h-14 rounded-2xl bg-secondary flex flex-col items-center justify-center shrink-0 leading-none shadow-glow">
              <span className="text-[10px] font-extrabold tracking-widest">DAY</span>
              <span className="text-2xl font-extrabold">{day.day_number}</span>
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-xl sm:text-3xl font-extrabold leading-snug drop-shadow">{day.theme || day.title || `Day ${day.day_number}`}</h3>
              {day.date && <p className="text-sm font-semibold text-indigo-100 mt-0.5">{formatDate(day.date)}</p>}
            </div>
          </div>

          {sights.length > 0 && destination && (
            <div className="flex flex-wrap gap-2 mt-4">
              {sights.slice(0, 5).map((a, i) => (
                <span key={`${a.name}-${i}`} className="inline-flex items-center gap-2 bg-white/15 backdrop-blur rounded-full pl-1 pr-3 py-1 text-xs font-bold max-w-[14rem]">
                  <CoverImage lookup={lookupFor(a)} fallbackLookup={{ q: destination, kind: 'city' }} gallery={{ q: a.name, city: destination, title: a.name }} alt={a.name} seed={a.name} showTag={false} className="w-7 h-7 rounded-full shrink-0" />
                  <span className="truncate">{a.name}</span>
                </span>
              ))}
            </div>
          )}

          {(spend > 0 || travel > 0 || stay > 0) && (
            <div className="flex flex-wrap gap-2 mt-4 text-xs font-extrabold">
              <span className="bg-white/15 backdrop-blur rounded-full px-3 py-1.5">Activities {formatINR(spend)}</span>
              <span className="bg-white/15 backdrop-blur rounded-full px-3 py-1.5">Local travel {formatINR(travel)}{km > 0 ? ` · ${km.toFixed(1)} km` : ''}</span>
              {stay > 0 && <span className="bg-white/15 backdrop-blur rounded-full px-3 py-1.5">Hotel tonight {formatINR(stay)}</span>}
              <span className="bg-secondary rounded-full px-3 py-1.5">Day total {formatINR(spend + travel + stay)}</span>
            </div>
          )}
        </div>
      </header>

      <div className="p-4 sm:p-6">
        {activities.length === 0 ? <p className="text-sm text-slate-500">No activities for this day.</p> : activities.map((act, idx) => (
          <div key={idx}>
            <TravelConnector travel={act.travel} fromStay={idx === 0} />
            <ActivityCard activity={act} destination={destination} travelers={travelers} />
            {idx < activities.length - 1 && !activities[idx + 1].travel && <div className="h-3" />}
          </div>
        ))}
      </div>
    </section>
  );
}
