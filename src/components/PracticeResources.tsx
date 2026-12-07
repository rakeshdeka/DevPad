import { useRef } from "react";
import { Icon } from "./Icons";

const resources = [
  { name: "NeetCode 150", bestFor: "A topic-by-topic interview roadmap with Python solutions and video walkthroughs.", action: "Open roadmap", url: "https://neetcode.io/roadmap" },
  { name: "Striver’s A2Z DSA Sheet", bestFor: "Learning DSA from the fundamentals through advanced topics.", action: "Open sheet", url: "https://takeuforward.org/prep-hub/strivers-a2z-dsa-sheet" },
  { name: "LeetCode 75", bestFor: "A shorter, fixed set of 75 interview problems.", action: "Open study plan", url: "https://leetcode.com/studyplan/leetcode-75/" },
  { name: "GeeksforGeeks 160", bestFor: "A daily problem-solving routine with written and video explanations.", action: "Open course", url: "https://www.geeksforgeeks.org/courses/gfg-160-series" },
  { name: "LeetCode Top Interview 150", bestFor: "Broad interview coverage when you have three or more months to prepare.", action: "Open study plan", url: "https://leetcode.com/studyplan/top-interview-150/" },
  { name: "Grind 75", bestFor: "A customizable interview plan based on your available weeks, hours, and preferred difficulty.", action: "Build your plan", url: "https://www.techinterviewhandbook.org/grind75/" },
  { name: "Striver’s 180", bestFor: "Interview revision with more medium and hard problems grouped by pattern.", action: "Open sheet", url: "https://takeuforward.org/prep-hub/strivers-180-master-dsa-patterns" },
  { name: "InterviewBit Programming", bestFor: "Level-by-level practice from time complexity and arrays through graphs and dynamic programming.", action: "Open practice track", url: "https://www.interviewbit.com/courses/1/" },
  { name: "AlgoMonster Roadmap", bestFor: "Learning how to recognize which algorithm pattern fits an unfamiliar problem.", action: "Open roadmap", url: "https://algo.monster/problems/roadmap" },
  { name: "CSES Problem Set", bestFor: "Extra algorithm practice once you’re comfortable with standard interview questions.", action: "Open problem set", url: "https://cses.fi/problemset/" },
];

export default function PracticeResources() {
  const details = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);

  function close() {
    if (details.current) details.current.open = false;
    trigger.current?.focus();
  }

  return (
    <details className="practice-resources" ref={details} onKeyDown={(event) => {
      if (event.key === "Escape" && details.current?.open) close();
    }}>
      <summary className="button download practice-trigger" aria-label="DSA Practice" ref={trigger}>
        <Icon name="book" /> <span>DSA<span className="practice-long-label"> Practice</span></span><Icon name="chevron" size={13} />
      </summary>
      <section className="practice-panel" aria-labelledby="practice-heading">
        <div className="practice-heading">
          <h2 id="practice-heading">DSA Practice</h2>
          <button className="icon-button" aria-label="Close DSA Practice" title="Close DSA Practice" onClick={close}><Icon name="close" /></button>
        </div>
        <ul className="practice-list">
          {resources.map(({ name, bestFor, action, url }) => (
            <li key={url}>
              <h3>{name}</h3>
              <p>{bestFor}</p>
              <a href={url} target="_blank" rel="noopener noreferrer" aria-label={action + " for " + name + " (opens in a new tab)"}>
                {action} <Icon name="external" size={12} />
              </a>
            </li>
          ))}
        </ul>
      </section>
    </details>
  );
}
