import { Clock, MapPin, Utensils, Landmark, Mountain, ShoppingBag, Bed, Bus, Sparkles, Palmtree, Star } from "lucide-react";
import { formatINR } from "../utils/formatters.js";
import CoverImage from "./ui/CoverImage";

const ICONS = [
  [/food|restaurant|dining|cafe|meal/i, Utensils],
  [/history|culture|heritage|museum|temple/i, Landmark],
  [/nature|adventure|trek|park/i, Mountain],
  [/shop|market/i, ShoppingBag],
  [/stay|hotel|accommodation/i, Bed],
  [/transit|transport|travel/i, Bus],
  [/relax|spa|beach/i, Palmtree],
];
const iconFor = (cat) => (ICONS.find(([re]) => re.test(cat || "")) || [null, Sparkles])[1];

// Meals, check-ins and transfers are not landmarks: they show the destination's banner photo instead of a landmark search.
const NOT_A_LANDMARK = /food|restaurant|dining|cafe|meal|stay|hotel|accommodation|transit|transport|travel/i;

export default function ActivityCard({ activity, destination = "", travelers = 1 }) {
  const Icon = iconFor(activity.category);
  const cost = Number(activity.estimated_cost_inr ?? activity.estimated_cost);
  const isLandmark = !NOT_A_LANDMARK.test(activity.category || "") && !!destination;
  const lookup = isLandmark ? { q: activity.name, kind: "place", exclude: destination, city: destination } : null;
  const fallbackLookup = destination ? { q: destination, kind: "city" } : null;
  // click the picture -> slider with 4-6 photos of this place (or of the destination for meals / hotel / transfers)
  const gallery = destination ? (isLandmark ? { q: activity.name, city: destination, title: activity.name } : { q: destination, city: "", title: destination }) : null;

  return (
    <article className="group rounded-3xl bg-white border border-slate-200 shadow-glass overflow-hidden hover:shadow-float hover:-translate-y-0.5 transition-all duration-300">
      {/* picture banner with the key info on top of it */}
      <div className="relative h-48 sm:h-60">
        <div className="absolute inset-0">
          <CoverImage lookup={lookup} fallbackLookup={fallbackLookup} gallery={gallery} alt={activity.name} seed={activity.name} icon={Icon} showTag={false}
            className="w-full h-full group-hover:[&>img]:scale-105 [&>img]:transition-transform [&>img]:duration-700" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-slate-950/30 pointer-events-none" aria-hidden="true" />

        <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center gap-2 pointer-events-none">
          <span className="inline-flex items-center gap-1.5 bg-primary/90 backdrop-blur text-white text-xs font-extrabold px-3 py-1.5 rounded-full"><Clock className="w-3.5 h-3.5" />{activity.start_time}</span>
          {activity.famous && <span className="inline-flex items-center gap-1 bg-amber-400 text-amber-950 text-[11px] font-extrabold uppercase tracking-wider px-2.5 py-1.5 rounded-full"><Star className="w-3 h-3 fill-amber-950" /> Famous</span>}
          {activity.category && <span className="text-[11px] font-extrabold uppercase tracking-wider text-white bg-secondary/90 backdrop-blur px-2.5 py-1.5 rounded-full">{activity.category}</span>}
          {Number.isFinite(cost) && (
            <span className="ml-auto text-sm font-extrabold text-emerald-950 bg-emerald-300 px-3 py-1.5 rounded-full">
              {cost > 0 ? formatINR(cost) : "Free"}
            </span>
          )}
        </div>

        <div className="absolute bottom-0 left-0 right-0 p-4 sm:p-5 pr-24 pointer-events-none">
          <h4 className="text-xl sm:text-2xl font-extrabold text-white leading-snug drop-shadow">{activity.name}</h4>
          {activity.location && <p className="flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-200 mt-1"><MapPin className="w-4 h-4 text-secondary shrink-0" /><span className="truncate">{activity.location}</span></p>}
        </div>
      </div>

      <div className="p-4 sm:p-5">
        {activity.description && <p className="text-sm sm:text-[15px] font-medium text-slate-700 leading-relaxed">{activity.description}</p>}
        <div className="flex flex-wrap items-center gap-2 mt-3 text-xs sm:text-sm font-bold text-slate-600">
          {activity.duration_minutes > 0 && <span className="inline-flex items-center gap-1.5 bg-slate-100 rounded-full px-3 py-1.5"><Clock className="w-4 h-4 text-secondary" />{activity.duration_minutes} min</span>}
          {Number.isFinite(cost) && cost > 0 && travelers > 1 && <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 rounded-full px-3 py-1.5">{formatINR(cost / travelers)} / person</span>}
        </div>
        {activity.notes && <p className="text-sm font-medium text-amber-800 bg-amber-50 rounded-xl px-3 py-2 mt-3">💡 {activity.notes}</p>}
      </div>
    </article>
  );
}
