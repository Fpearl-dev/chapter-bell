import { useEffect, useState, type ReactNode } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { termNameFor } from "@/lib/bell/dates";
import { courseStats, remainingMinutes, syllabusText } from "@/lib/bell/logic";
import { useBell } from "@/lib/bell/store";
import { Button, Field, fieldClass, Meter, Sheet } from "./ui";
import { CourseGuide } from "./course-guide";
import { HoldConfirm, LiquidHeart, OriginMenu, SearchExpand } from "./motion";

const IMPORT_HINT = `# HIST 210 — Modern Africa
The Atlantic trade | Thornton, ch. 2 | 45
Equiano excerpts | pp. 12–40 | 30
# ECON 201 — Microeconomics
Preferences | Varian, ch. 4 | 30`;

export function SyllabusView() {
  const terms = useBell((state) => state.terms);
  const courses = useBell((state) => state.courses);
  const readings = useBell((state) => state.readings);
  const entries = useBell((state) => state.entries);
  const termId = useBell((state) => state.activeTermId);
  const setActiveTerm = useBell((state) => state.setActiveTerm);
  const beginYear = useBell((state) => state.beginYear);
  const removeTerm = useBell((state) => state.removeTerm);
  const updateCourse = useBell((state) => state.updateCourse);
  const removeCourse = useBell((state) => state.removeCourse);
  const moveCourse = useBell((state) => state.moveCourse);
  const addReading = useBell((state) => state.addReading);
  const updateReading = useBell((state) => state.updateReading);
  const removeReading = useBell((state) => state.removeReading);
  const toggleLoved = useBell((state) => state.toggleLoved);
  const moveReading = useBell((state) => state.moveReading);
  const importSyllabus = useBell((state) => state.importSyllabus);

  const [yearOpen, setYearOpen] = useState(false);
  const [yearName, setYearName] = useState(termNameFor(new Date()));
  const [wipeArmed, setWipeArmed] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [editCourseId, setEditCourseId] = useState<string | null>(null);
  const [readingCourseId, setReadingCourseId] = useState<string | null>(null);
  const [editReadingId, setEditReadingId] = useState<string | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importNote, setImportNote] = useState("");
  const [copied, setCopied] = useState(false);
  const [query, setQuery] = useState("");

  const term = terms.find((item) => item.id === termId);
  const stats = courseStats(courses, readings, entries, termId);
  const editingCourse = courses.find((course) => course.id === editCourseId);
  const editingReading = readings.find((reading) => reading.id === editReadingId);
  const needle = query.trim().toLowerCase();
  const visible = needle
    ? stats.filter((item) => {
        const papers = readings.filter((reading) => reading.courseId === item.course.id);
        const hay = [
          item.course.code,
          item.course.title,
          item.course.lecturer,
          ...papers.flatMap((paper) => [paper.title, paper.cite]),
        ]
          .join(" ")
          .toLowerCase();
        return hay.includes(needle);
      })
    : stats;

  return (
    <div className="rise">
      <p className="text-sm text-muted">This year</p>
      <h1 className="mt-2 font-display text-4xl leading-none">{term?.name ?? "Courses"}</h1>
      <p className="mt-3 text-pretty text-sm text-muted">
        Courses change when the year turns. Start a new year and the previous list stays as a record you can still open.
      </p>

      {terms.length > 1 ? (
        <div className="mt-4 flex gap-2 overflow-x-auto">
          {terms.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTerm(item.id)}
              className={cn(
                "glass-rim min-h-11 shrink-0 rounded-full px-3 text-sm",
                item.id === termId ? "glass-binding" : "glass text-ink",
              )}
            >
              {item.name}
            </button>
          ))}
        </div>
      ) : null}

      {term ? <YearName id={term.id} name={term.name} /> : null}

      <div className="mt-4 flex flex-col gap-2">
        <Button magnetic onClick={() => setGuideOpen(true)}>Add courses</Button>
        <Button tone="line" onClick={() => { setImportNote(""); setImportOpen(true); }}>
          Paste a syllabus
        </Button>
        <Button tone="ghost" onClick={() => { setWipeArmed(false); setYearName(termNameFor(new Date())); setYearOpen(true); }}>
          New year
        </Button>
      </div>

      {stats.length === 0 ? (
        <p className="mt-8 text-pretty text-sm text-muted">
          No courses yet. Start with the codes. Each one then asks for a name, an optional lecturer, and the topics.
        </p>
      ) : (
        <>
          <div className="mt-4">
            <SearchExpand value={query} onChange={setQuery} />
          </div>
          {visible.length === 0 ? (
            <p className="mt-6 text-sm text-muted">Nothing matches that search.</p>
          ) : (
        <ul className="mt-6 space-y-3">
          {visible.map((item, index) => {
            const papers = readings
              .filter((reading) => reading.courseId === item.course.id)
              .sort((a, b) => a.order - b.order);
            return (
              <li key={item.course.id} className="glass rounded-card px-4 py-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs tracking-widest text-binding uppercase">{item.course.code}</p>
                    <h2 className="mt-1 font-display text-2xl leading-tight">{item.course.title}</h2>
                    {item.course.lecturer ? (
                      <p className="mt-1 text-sm text-muted">{item.course.lecturer}</p>
                    ) : null}
                  </div>
                  <div className="flex shrink-0">
                    <IconButton label="Move course up" disabled={index === 0} onClick={() => moveCourse(item.course.id, -1)}>
                      <ChevronUp className="size-4" />
                    </IconButton>
                    <IconButton
                      label="Move course down"
                      disabled={index === stats.length - 1}
                      onClick={() => moveCourse(item.course.id, 1)}
                    >
                      <ChevronDown className="size-4" />
                    </IconButton>
                  </div>
                </div>
                <div className="mt-3">
                  <Meter value={item.logged} max={Math.max(item.total, 1)} />
                </div>
                <p className="mt-2 text-sm text-muted">
                  {item.done} of {item.count} papers finished
                </p>

                <ul className="mt-3 divide-y divide-line">
                  {papers.map((paper, paperIndex) => {
                    const left = remainingMinutes(paper, entries);
                    return (
                      <li key={paper.id} className="py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className={cn("text-sm", left === 0 && "text-muted")}>{paper.title}</p>
                            {paper.cite ? <p className="text-sm text-muted">{paper.cite}</p> : null}
                            <p className="text-sm tabular-nums text-muted">
                              {left === 0 ? "Finished" : `${left} of ${paper.minutes} min left`}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center">
                            <LiquidHeart
                              on={Boolean(paper.loved)}
                              label={paper.loved ? `Unlove ${paper.title}` : `Love ${paper.title}`}
                              onToggle={() => toggleLoved(paper.id)}
                            />
                            <IconButton
                              label="Move paper up"
                              disabled={paperIndex === 0}
                              onClick={() => moveReading(paper.id, -1)}
                            >
                              <ChevronUp className="size-4" />
                            </IconButton>
                            <IconButton
                              label="Move paper down"
                              disabled={paperIndex === papers.length - 1}
                              onClick={() => moveReading(paper.id, 1)}
                            >
                              <ChevronDown className="size-4" />
                            </IconButton>
                          </div>
                        </div>
                        <div className="mt-1 flex gap-1">
                          <Button tone="ghost" className="px-2" onClick={() => setEditReadingId(paper.id)}>
                            Edit
                          </Button>
                          <Button tone="ghost" className="px-2 text-muted" onClick={() => removeReading(paper.id)}>
                            Remove
                          </Button>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button tone="line" onClick={() => setReadingCourseId(item.course.id)}>
                    Add a paper
                  </Button>
                  <OriginMenu label="Course">
                    <button
                      type="button"
                      role="menuitem"
                      className="min-h-11 w-full rounded-xl px-3 text-left text-sm"
                      onClick={() => setEditCourseId(item.course.id)}
                    >
                      Edit course
                    </button>
                    <HoldConfirm label="Hold to remove" onConfirm={() => removeCourse(item.course.id)} />
                  </OriginMenu>
                </div>
              </li>
            );
          })}
        </ul>
          )}
        </>
      )}

      {stats.length > 0 ? (
        <Button
          tone="ghost"
          className="mt-4"
          onClick={() => {
            const text = syllabusText(courses, readings, termId);
            void navigator.clipboard?.writeText(text).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 2000);
            });
          }}
        >
          {copied ? "Copied" : "Copy this year’s list"}
        </Button>
      ) : null}

      {terms.length > 1 && term ? (
        <Button tone="ghost" className="mt-2 text-muted" onClick={() => removeTerm(term.id)}>
          Remove {term.name}
        </Button>
      ) : null}

      <CourseGuide open={guideOpen} onClose={() => setGuideOpen(false)} />

      <Sheet open={Boolean(editingCourse)} title="Edit course" onClose={() => setEditCourseId(null)}>
        {editingCourse ? (
          <CourseForm
            initial={editingCourse}
            submitLabel="Save course"
            onSubmit={(draft) => {
              updateCourse(editingCourse.id, draft);
              setEditCourseId(null);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet open={Boolean(readingCourseId)} title="Add a paper" onClose={() => setReadingCourseId(null)}>
        <ReadingForm
          submitLabel="Add paper"
          onSubmit={(draft) => {
            if (readingCourseId) addReading(readingCourseId, draft);
            setReadingCourseId(null);
          }}
        />
      </Sheet>

      <Sheet open={Boolean(editingReading)} title="Edit paper" onClose={() => setEditReadingId(null)}>
        {editingReading ? (
          <ReadingForm
            initial={editingReading}
            submitLabel="Save paper"
            onSubmit={(draft) => {
              updateReading(editingReading.id, draft);
              setEditReadingId(null);
            }}
          />
        ) : null}
      </Sheet>

      <Sheet open={importOpen} title="Paste a syllabus" onClose={() => setImportOpen(false)}>
        <p className="text-pretty text-sm text-muted">
          One course per # line, then each paper. End a paper line with the minutes it should take.
        </p>
        <textarea
          className={`${fieldClass} mt-3 min-h-48 py-3`}
          value={importText}
          placeholder={IMPORT_HINT}
          onChange={(event) => setImportText(event.target.value)}
        />
        {importNote ? <p className="mt-2 text-sm text-ink">{importNote}</p> : null}
        <Button
          className="mt-4 w-full"
          onClick={() => {
            const added = importSyllabus(importText);
            if (added === 0) {
              setImportNote("Nothing imported. Start a course with # CODE — Title.");
              return;
            }
            setImportText("");
            setImportOpen(false);
          }}
        >
          Import
        </Button>
      </Sheet>

      <Sheet open={yearOpen} title="New year" onClose={() => setYearOpen(false)}>
        <p className="text-pretty text-sm text-muted">
          The new year starts empty. Previous years stay in the switcher unless you drop them.
        </p>
        <Field label="Name">
          <input className={`${fieldClass} mt-1`} value={yearName} maxLength={40} onChange={(event) => setYearName(event.target.value)} />
        </Field>
        <Button
          className="mt-4 w-full"
          onClick={() => {
            beginYear(yearName, false);
            setYearOpen(false);
          }}
        >
          Open a new year
        </Button>
        {wipeArmed ? (
          <Button
            tone="line"
            className="mt-2 w-full"
            onClick={() => {
              beginYear(yearName, true);
              setYearOpen(false);
              setWipeArmed(false);
            }}
          >
            Drop every saved year
          </Button>
        ) : (
          <Button tone="ghost" className="mt-2 w-full text-muted" onClick={() => setWipeArmed(true)}>
            Replace everything instead
          </Button>
        )}
      </Sheet>
    </div>
  );
}

function YearName({ id, name }: { id: string; name: string }) {
  const renameTerm = useBell((state) => state.renameTerm);
  const [draft, setDraft] = useState(name);

  useEffect(() => {
    setDraft(name);
  }, [id, name]);

  return (
    <label className="mt-4 block">
      <span className="mb-1.5 block text-sm text-muted">Year name</span>
      <input
        className={fieldClass}
        value={draft}
        maxLength={40}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => {
          renameTerm(id, draft);
          if (!draft.trim()) setDraft(name);
        }}
      />
    </label>
  );
}

function IconButton({
  label,
  disabled,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-11 place-items-center text-muted disabled:opacity-30"
    >
      {children}
    </button>
  );
}

function CourseForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: { code: string; title: string; lecturer: string };
  submitLabel: string;
  onSubmit: (draft: { code: string; title: string; lecturer: string }) => void;
}) {
  const [code, setCode] = useState(initial?.code ?? "");
  const [title, setTitle] = useState(initial?.title ?? "");
  const [lecturer, setLecturer] = useState(initial?.lecturer ?? "");
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ code, title, lecturer });
      }}
    >
      <Field label="Code">
        <input className={fieldClass} value={code} maxLength={16} onChange={(event) => setCode(event.target.value)} required />
      </Field>
      <Field label="Title">
        <input className={fieldClass} value={title} maxLength={80} onChange={(event) => setTitle(event.target.value)} required />
      </Field>
      <Field label="Lecturer, if you want it">
        <input className={fieldClass} value={lecturer} maxLength={60} onChange={(event) => setLecturer(event.target.value)} />
      </Field>
      <Button type="submit" className="w-full" disabled={!code.trim() || !title.trim()}>
        {submitLabel}
      </Button>
    </form>
  );
}

function ReadingForm({
  initial,
  submitLabel,
  onSubmit,
}: {
  initial?: { title: string; cite: string; minutes: number };
  submitLabel: string;
  onSubmit: (draft: { title: string; cite: string; minutes: number }) => void;
}) {
  const [title, setTitle] = useState(initial?.title ?? "");
  const [cite, setCite] = useState(initial?.cite ?? "");
  const [minutes, setMinutes] = useState(String(initial?.minutes ?? 30));
  return (
    <form
      className="space-y-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit({ title, cite, minutes: Number(minutes) });
      }}
    >
      <Field label="Title">
        <input className={fieldClass} value={title} maxLength={120} onChange={(event) => setTitle(event.target.value)} required />
      </Field>
      <Field label="Where to find it">
        <input className={fieldClass} value={cite} maxLength={120} placeholder="Author, chapter, pages" onChange={(event) => setCite(event.target.value)} />
      </Field>
      <Field label="Minutes">
        <input
          className={fieldClass}
          type="number"
          min={5}
          max={180}
          value={minutes}
          onChange={(event) => setMinutes(event.target.value)}
        />
      </Field>
      <Button type="submit" className="w-full" disabled={!title.trim()}>
        {submitLabel}
      </Button>
    </form>
  );
}
