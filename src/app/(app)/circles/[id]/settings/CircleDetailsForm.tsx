"use client";
import { useActionState } from "react";
import { updateCircle } from "../../actions";
import { FormMessage } from "@/components/FormMessage";
import { SubmitButton } from "@/components/SubmitButton";

export function CircleDetailsForm({ circle }: { circle: { id: string; name: string; description: string | null; members_can_invite: boolean } }) {
  const [state, action] = useActionState(updateCircle, undefined);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="circle_id" value={circle.id} />
      <div>
        <label htmlFor="name" className="label">Name</label>
        <input id="name" name="name" defaultValue={circle.name} required maxLength={80} className="field" />
      </div>
      <div>
        <label htmlFor="description" className="label">Description</label>
        <input id="description" name="description" defaultValue={circle.description ?? ""} maxLength={500} className="field" />
      </div>
      <label className="flex items-center gap-3">
        <input type="checkbox" name="members_can_invite" defaultChecked={circle.members_can_invite} className="size-5 accent-tomato" />
        Members can invite people
      </label>
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}
