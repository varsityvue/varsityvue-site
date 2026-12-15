import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { getFeaturedAthlete, type Spotlight } from "@/data/featured-athletes";
import ShareAction from "@/components/ShareAction";
import { getSchoolLogoPath } from "@/data/school-logos";
import type { School } from "@/types/platform";
import styles from "./FeaturedAthlete.module.css";

export default function FeaturedAthlete({ school, season }: { school: School; season: number }) {
  const athlete = getFeaturedAthlete(school.slug, season);
  return athlete ? <FeaturedAthleteCard school={school} athlete={athlete} /> : null;
}

export function FeaturedAthleteCard({ school, athlete, standalone = false }: {
  school: School; athlete: Spotlight; standalone?: boolean;
}) {
  const { anchor, name, number, photos, rushing, receiving, season } = athlete;
  const logo = getSchoolLogoPath(school.slug);
  const Heading = standalone ? "h1" : "h2";
  return (
    <section
      id={anchor}
      aria-labelledby={`${anchor}-name`}
      className="mx-auto w-full max-w-6xl scroll-mt-24 px-4 pt-5 sm:scroll-mt-28 sm:px-6 lg:px-8"
    >
      <div className={styles.card}>
        <div className={styles.identity}>
          <div className={styles.numeral} aria-hidden="true">
            {number}
          </div>
          <p className={styles.kicker}>Featured Athlete</p>
          <Heading className={styles.name} id={`${anchor}-name`}>
            {name} <span>#{number}</span>
          </Heading>
          <p className={styles.team}>
            {school.fullName} <span>·</span> Class of {athlete.classYear}
          </p>
          <p className={styles.bio}>
            {athlete.positions} <span>·</span> {athlete.measurements}
          </p>
          {logo && (
            <div className={styles.teamBadge}>
              <Image fill unoptimized className="object-contain" src={logo} alt={`${school.fullName} logo`} />
            </div>
          )}
        </div>
        <div className={styles.film}>
          <div
            role="group"
            aria-label={`${name} photos`}
            className="grid"
            style={{ gridTemplateColumns: `repeat(${photos.length}, minmax(0, 1fr))` }}
          >
            {photos.map((photo, index) => {
              const id = `${anchor}-photo-${index}`;
              return (
                <div className="contents" key={photo.src}>
                  <input
                    className="peer sr-only"
                    id={id}
                    type="radio"
                    name={`${anchor}-photos`}
                    defaultChecked={index === 0}
                  />
                  <label
                    htmlFor={id}
                    className="row-start-2 flex min-h-11 cursor-pointer items-center justify-center border-b-2 border-transparent px-1 text-center"
                  >
                    {photo.label}
                  </label>
                  <figure className="relative col-span-full row-start-1 hidden aspect-[4/3] overflow-hidden peer-checked:block">
                    <Image
                      fill
                      src={photo.src}
                      alt={photo.alt}
                      sizes="(min-width: 1152px) 522px, (min-width: 840px) 46vw, (min-width: 610px) 560px, 92vw"
                      className="object-cover"
                      style={{
                        objectPosition: photo.position,
                        scale: photo.scale,
                        transformOrigin: "top left",
                      }}
                    />
                  </figure>
                </div>
              );
            })}
          </div>
        </div>
        <div className={styles.report}>
          <p className={styles.checkpoint}>
            {season} <span>·</span> {athlete.through}
          </p>
          <dl>
            <div className={`${styles.stat} ${styles.score}`}>
              <dt>Total touchdowns</dt>
              <dd className={styles.number}>{athlete.totalTDs}</dd>
              <dd className={styles.detail}>
                <b>{rushing.touchdowns}</b> rushing <span>·</span> <b>{receiving.touchdowns}</b> receiving
                <br />
                <b>{athlete.interceptionTDs}</b> interception return <span>·</span>{" "}
                <b>{athlete.kickoffTDs}</b> kickoff return
              </dd>
            </div>
            <div className={styles.stat}>
              <dt>Yards from scrimmage</dt>
              <dd className={styles.number}>{athlete.scrimmageYards.toLocaleString("en-US")}</dd>
              <dd className={styles.detail}>
                <b>{rushing.yards.toLocaleString("en-US")}</b> rushing <span>·</span>{" "}
                <b>{receiving.yards.toLocaleString("en-US")}</b> receiving
              </dd>
            </div>
          </dl>
          <div className={styles.story}>
            <p>{athlete.recap}</p>
          </div>
          <div className={styles.profileLinks}>
            <div className={styles.actions}>
              <a className={styles.hudl} href={athlete.hudl} aria-label={`View Hudl profile for ${name}`}>
                View Hudl profile <ArrowUpRight aria-hidden="true" />
              </a>
              <ShareAction label="Share" title={`${name}’s featured athlete spotlight`} url={athlete.shareUrl} />
            </div>
            <div className={styles.secondary}>
              <a href={`https://www.instagram.com/${athlete.instagram}/`}>
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4.2" />
                  <circle cx="17.5" cy="6.7" r=".5" />
                </svg>
                @{athlete.instagram}
              </a>
              <a href={athlete.stats}>
                MaxPreps stats <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
