import { Photo, mentorPhoto } from "@/components/landing-v2/Avatar";
import { mentor } from "@/lib/content";

/** Right-hand panel on the login and sign-up pages: the mentor's portrait with one line from him */
export default function PortraitPanel({ quote }: { quote: string }) {
  return (
    <div className="relative h-full bg-[#dfe6f7]">
      <Photo src={mentorPhoto} className="object-[50%_18%]" />
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[62%] bg-gradient-to-t from-[#0b1230]/85 via-[#0b1230]/35 to-transparent" />
      <figure className="absolute inset-x-0 bottom-0 p-10 xl:p-12">
        <blockquote className="v2-display max-w-[460px] text-balance text-[clamp(1.9rem,2.6vw,2.6rem)] font-semibold leading-[1.08] text-white">
          “{quote}”
        </blockquote>
        <figcaption className="mt-5 text-[14px] text-white/75">
          <span className="font-semibold text-white">{mentor.name}</span> · {mentor.role}
        </figcaption>
      </figure>
    </div>
  );
}
