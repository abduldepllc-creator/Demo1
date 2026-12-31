"use client";

import { create } from "zustand";
import { Drawer } from "@/components/ui/drawer";

type Question = { title: string; text: string; action: string; answer: (yes: boolean) => void };

const useQuestion = create<{ question: Question | null }>(() => ({ question: null }));

/** Asks in a small window: `if (await confirm({...})) ...` */
export function confirm(question: Omit<Question, "answer">) {
  return new Promise<boolean>((resolve) => {
    useQuestion.setState({
      question: {
        ...question,
        answer: (yes) => {
          useQuestion.setState({ question: null });
          resolve(yes);
        },
      },
    });
  });
}

export const confirmDelete = (name: string, text = "This cannot be undone.") =>
  confirm({ title: `Delete ${name}?`, text, action: "Delete" });

export const confirmDiscard = () =>
  confirm({ title: "Discard your changes?", text: "They have not been saved.", action: "Discard" });

export function ConfirmHost() {
  const question = useQuestion((state) => state.question);
  return (
    <Drawer
      open={question !== null}
      onClose={() => question?.answer(false)}
      title={question?.title ?? ""}
      side="center"
      className="max-w-md"
    >
      {question && (
        <div className="p-5">
          <p className="text-muted">{question.text}</p>
          <div className="mt-6 flex justify-end gap-2">
            <button
              type="button"
              autoFocus
              onClick={() => question.answer(false)}
              className="btn btn-outline"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => question.answer(true)}
              className="btn bg-danger text-white hover:bg-danger/85"
            >
              {question.action}
            </button>
          </div>
        </div>
      )}
    </Drawer>
  );
}
