"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { TEAM, TEAM_INTRO } from "@/lib/team";

// Photos are hosted on tbd.edu.vn; if one fails to load, show the lecturer's initials instead.
function Avatar({ name, photo }: { name: string; photo: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    const initials = name.split(" ").slice(-2).map((word) => word[0]).join("");
    return (
      <div aria-hidden className="flex size-24 items-center justify-center rounded-2xl bg-navy-100 text-2xl font-bold text-navy-700">
        {initials}
      </div>
    );
  }
  return (
    <Image
      src={photo}
      alt={name}
      width={280}
      height={280}
      unoptimized
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className="size-24 rounded-2xl bg-navy-50 object-cover"
    />
  );
}

export function TeamSection() {
  return (
    <section className="card mt-6 p-6" aria-labelledby="team-title">
      <p className="text-sm font-semibold tracking-widest text-gold-800 uppercase">{TEAM_INTRO.eyebrow}</p>
      <h2 id="team-title" className="mt-1 text-xl font-bold text-navy-900 sm:text-2xl">{TEAM_INTRO.title}</h2>
      <p className="mt-2 max-w-3xl text-slate-600">{TEAM_INTRO.lede}</p>

      <ul className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TEAM.map((person) => (
          <li key={person.name} className="rounded-2xl border border-slate-200 p-4 transition-colors hover:border-gold-400">
            <Avatar name={person.name} photo={person.photo} />
            <h3 className="mt-3 font-bold text-navy-900">{person.name}</h3>
            <p className="text-sm font-semibold text-gold-800">{person.role}</p>
            <p className="mt-2 text-sm text-slate-600">{person.bio}</p>
          </li>
        ))}
      </ul>

      <a href={TEAM_INTRO.moreUrl} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-6">
        {TEAM_INTRO.moreLabel} <ArrowUpRight className="size-4" aria-hidden />
      </a>
    </section>
  );
}
