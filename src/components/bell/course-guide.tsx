import { useState } from "react";
import { useBell } from "@/lib/bell/store";
import { Button, Field, fieldClass, Sheet } from "./ui";

type TopicDraft = { title: string; cite: string; minutes: string };

type CourseDraft = {
  code: string;
  title: string;
  lecturer: string;
  topics: TopicDraft[];
};

function parseCodes(text: string): string[] {
  const seen = new Set<string>();
  const codes: string[] = [];
  for (const raw of text.split(/[\n,]+/)) {
    const code = raw.trim().replace(/\s+/g, " ").toUpperCase().slice(0, 16);
    if (!code || seen.has(code)) continue;
    seen.add(code);
    codes.push(code);
  }
  return codes;
}

export function CourseGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const addCourse = useBell((state) => state.addCourse);
  const addReading = useBell((state) => state.addReading);
  const [codesText, setCodesText] = useState("");
  const [codesNote, setCodesNote] = useState("");
  const [drafts, setDrafts] = useState<CourseDraft[]>([]);
  const [index, setIndex] = useState(-1);
  const [note, setNote] = useState("");
  const [topicTitle, setTopicTitle] = useState("");
  const [topicCite, setTopicCite] = useState("");
  const [topicMinutes, setTopicMinutes] = useState("30");

  function close() {
    setCodesText("");
    setCodesNote("");
    setDrafts([]);
    setIndex(-1);
    setNote("");
    setTopicTitle("");
    setTopicCite("");
    setTopicMinutes("30");
    onClose();
  }

  function startCodes() {
    const codes = parseCodes(codesText);
    if (codes.length === 0) {
      setCodesNote("Add at least one code, such as HIST 210.");
      return;
    }
    setDrafts(
      codes.map(
        (code) => drafts.find((item) => item.code === code) ?? { code, title: "", lecturer: "", topics: [] },
      ),
    );
    setIndex(0);
    setNote("");
    setTopicTitle("");
    setTopicCite("");
    setTopicMinutes("30");
  }

  function patch(next: Partial<CourseDraft>) {
    setDrafts((current) => current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...next } : item)));
  }

  function goBack() {
    setNote("");
    setTopicTitle("");
    setTopicCite("");
    setTopicMinutes("30");
    setIndex(index - 1);
  }

  function addTopic() {
    const title = topicTitle.trim();
    if (!title) {
      setNote("Name the topic, or leave topics for later.");
      return;
    }
    const current = drafts[index];
    if (!current) return;
    patch({
      topics: [...current.topics, { title, cite: topicCite.trim(), minutes: topicMinutes || "30" }],
    });
    setTopicTitle("");
    setTopicCite("");
    setTopicMinutes("30");
    setNote("");
  }

  function removeTopic(topicIndex: number) {
    const current = drafts[index];
    if (!current) return;
    patch({ topics: current.topics.filter((_, itemIndex) => itemIndex !== topicIndex) });
  }

  function goNext() {
    const current = drafts[index];
    if (!current?.title.trim()) {
      setNote("Give this course a name. The lecturer can wait.");
      return;
    }
    const topics = topicTitle.trim()
      ? [...current.topics, { title: topicTitle.trim(), cite: topicCite.trim(), minutes: topicMinutes || "30" }]
      : current.topics;
    const ready = drafts.map((item, itemIndex) => (itemIndex === index ? { ...item, topics } : item));
    setDrafts(ready);
    setNote("");
    setTopicTitle("");
    setTopicCite("");
    setTopicMinutes("30");
    if (index < ready.length - 1) {
      setIndex(index + 1);
      return;
    }
    for (const draft of ready) {
      const id = addCourse({ code: draft.code, title: draft.title, lecturer: draft.lecturer });
      if (!id) continue;
      for (const topic of draft.topics) {
        addReading(id, {
          title: topic.title,
          cite: topic.cite,
          minutes: Number(topic.minutes) || 30,
        });
      }
    }
    close();
  }

  const current = index >= 0 ? drafts[index] : null;

  return (
    <Sheet open={open} title={current ? current.code : "Course codes"} onClose={close}>
      {current ? (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Course {index + 1} of {drafts.length}. The lecturer is optional. Add a topic for each paper you already know.
          </p>
          <Field label="Course name">
            <input
              className={fieldClass}
              value={current.title}
              maxLength={80}
              placeholder="Modern Africa"
              onChange={(event) => patch({ title: event.target.value })}
            />
          </Field>
          <Field label="Lecturer, if you want it">
            <input
              className={fieldClass}
              value={current.lecturer}
              maxLength={60}
              placeholder="Optional"
              onChange={(event) => patch({ lecturer: event.target.value })}
            />
          </Field>
          <div>
            <p className="text-sm text-muted">Topics</p>
            {current.topics.length > 0 ? (
              <ul className="mt-2 space-y-2">
                {current.topics.map((topic, topicIndex) => (
                  <li key={`${topic.title}-${topicIndex}`} className="glass flex items-center justify-between gap-2 rounded-xl px-3 py-2">
                    <span className="min-w-0 text-sm">
                      {topic.title}
                      <span className="text-muted"> · {topic.minutes || "30"} min</span>
                    </span>
                    <Button tone="ghost" className="px-2 text-muted" onClick={() => removeTopic(topicIndex)}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-muted">None yet. You can add papers later too.</p>
            )}
          </div>
          <Field label="Topic">
            <input
              className={fieldClass}
              value={topicTitle}
              maxLength={120}
              placeholder="The Atlantic trade"
              onChange={(event) => setTopicTitle(event.target.value)}
            />
          </Field>
          <Field label="Where to find it">
            <input
              className={fieldClass}
              value={topicCite}
              maxLength={120}
              placeholder="Optional. Author, chapter, pages"
              onChange={(event) => setTopicCite(event.target.value)}
            />
          </Field>
          <Field label="Minutes">
            <input
              className={fieldClass}
              type="number"
              min={5}
              max={180}
              value={topicMinutes}
              onChange={(event) => setTopicMinutes(event.target.value)}
            />
          </Field>
          <Button tone="line" className="w-full" onClick={addTopic} disabled={!topicTitle.trim()}>
            Add this topic
          </Button>
          {note ? <p className="text-sm text-ink">{note}</p> : null}
          <div className="flex gap-2">
            <Button
              tone="line"
              className="flex-1"
              onClick={goBack}
            >
              Back
            </Button>
            <Button className="flex-1" onClick={goNext}>
              {index === drafts.length - 1 ? "Save courses" : "Next course"}
            </Button>
          </div>
        </div>
      ) : (
        <div>
          <p className="text-pretty text-sm text-muted">
            Put one course code on each line. Next, each code gets its own step for the name, an optional lecturer, and the topics.
          </p>
          <textarea
            className={`${fieldClass} mt-3 min-h-36 py-3`}
            value={codesText}
            placeholder={"HIST 210\nECON 201\nENG 104"}
            onChange={(event) => setCodesText(event.target.value)}
          />
          {codesNote ? <p className="mt-2 text-sm text-ink">{codesNote}</p> : null}
          <Button className="mt-4 w-full" onClick={startCodes}>
            Next
          </Button>
        </div>
      )}
    </Sheet>
  );
}
