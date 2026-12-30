import type { PersonStat } from '../utils/galleryLogic';
import { formatPersianDate, toPersianDigits } from '../utils/galleryLogic';

interface PeopleExplorerProps {
  peopleStats: PersonStat[];
  onSelectPerson: (personId: string) => void;
}

export function PeopleExplorer({ peopleStats, onSelectPerson }: PeopleExplorerProps) {
  return (
    <section aria-labelledby="people-heading" className="space-y-6">
      <div className="border-b border-[#E5E7EB] pb-4 dark:border-[#1F242D]">
        <h1
          id="people-heading"
          className="text-xl font-bold text-[#111827] dark:text-[#F3F4F6]"
        >
          چهره‌ها و افراد شناسایی‌شده
        </h1>
        <p className="mt-1 text-sm text-[#6B7280] dark:text-[#9CA3AF]">
          خوشه‌بندی یکپارچه چهره‌ها در همه اکانت‌های متصل؛ با کلیک روی هر فرد، تمام عکس‌ها و ویدئوهای او نمایش داده می‌شود.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {peopleStats.map((person) => (
          <button
            key={person.id}
            type="button"
            onClick={() => onSelectPerson(person.id)}
            className="group flex flex-col items-center rounded-xl border border-[#E5E7EB] bg-white p-6 text-center transition-shadow hover:shadow-md dark:border-[#1F242D] dark:bg-[#13171E]"
          >
            <div className="relative h-28 w-28 overflow-hidden rounded-full border border-[#E5E7EB] bg-[#ECEEF2] dark:border-[#2C3340] dark:bg-[#1A1F28]">
              <img
                src={person.avatarImageUrl}
                alt={`چهره ${person.name}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover transition-transform duration-300"
                style={{
                  objectPosition: person.objectPosition,
                  transform: `scale(${person.zoomScale})`,
                  transformOrigin: person.objectPosition,
                }}
              />
            </div>

            <h2 className="mt-4 text-base font-semibold text-[#111827] group-hover:text-[#2563EB] transition-colors dark:text-[#F3F4F6] dark:group-hover:text-[#60A5FA]">
              {person.name}
            </h2>
            <p className="mt-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              {person.relation}
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums">{toPersianDigits(person.count)} مورد</span>
              {person.videoCount > 0 && (
                <>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="tabular-nums">{toPersianDigits(person.videoCount)} ویدئو</span>
                </>
              )}
            </p>
            {person.latestDate && (
              <p className="mt-2 text-[11px] text-[#9CA3AF] tabular-nums">
                آخرین ثبت: {formatPersianDate(person.latestDate)}
              </p>
            )}
          </button>
        ))}
      </div>
    </section>
  );
}
