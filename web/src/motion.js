// All card motion lives in this file. The game code calls these functions and
// never calls GSAP directly, so you can retune or replace the animation
// library here without touching the game logic.
import { gsap } from "gsap";
import { Flip } from "gsap/Flip";
import { Draggable } from "gsap/Draggable";

gsap.registerPlugin(Flip, Draggable);

export const settings = {
  duration: 0.5,
  ease: "back.out(1.6)",
  back: "power2.out",
  enterStagger: 0.04,
};

const reduce = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const CARDS = "[data-flip-id]";
let saved = null;

// Record where every card is. Call this just before a state change moves
// cards, then call `play` after React renders the change.
export function capture() {
  saved = Flip.getState(CARDS);
}

// Start a tween from another element's position, so the card appears to fly
// from there to its slot.
function flyFrom(card, from, delay = 0) {
  const a = from.getBoundingClientRect();
  const b = card.getBoundingClientRect();
  gsap.from(card, {
    x: a.left + a.width / 2 - (b.left + b.width / 2),
    y: a.top + a.height / 2 - (b.top + b.height / 2),
    rotation: -25,
    scale: 0.5,
    opacity: 0,
    duration: settings.duration,
    ease: "power2.out",
    delay,
  });
}

// Animate every card from its recorded place to its new place. When `fly`
// names a card and an element, that card enters from the element, such as a
// card another player places from their hand.
export function play(fly = null) {
  if (!saved) return;
  const state = saved;
  saved = null;
  // A dropped card still carries its drag offset. Clear it so the card's end
  // place is its slot, then animate from where the player let go.
  gsap.set(CARDS, { x: 0, y: 0 });
  if (reduce()) return;
  Flip.from(state, {
    targets: CARDS,
    duration: settings.duration,
    ease: settings.ease,
    nested: true,
    onEnter: (els) => {
      const flown = fly?.from && els.find((el) => el.dataset.card === String(fly.card));
      if (flown) flyFrom(flown, fly.from);
      const rest = els.filter((el) => el !== flown);
      if (rest.length) gsap.fromTo(rest, { opacity: 0, scale: 0.6, y: -30 }, { opacity: 1, scale: 1, y: 0, duration: settings.duration, ease: settings.ease, stagger: settings.enterStagger });
    },
  });
}

// Deal the hand from the draw pile, one card after another.
export function deal(cards, pile) {
  saved = null;
  if (reduce() || !pile) return;
  cards.forEach((card, i) => flyFrom(card, pile, i * 0.06));
}

// Send a card back to its slot after a refused or empty drop.
export function snapBack(el) {
  if (el) gsap.to(el, { x: 0, y: 0, duration: reduce() ? 0 : 0.3, ease: settings.back });
}

export function shake(el) {
  if (el && !reduce()) gsap.fromTo(el, { x: -8 }, { x: 0, duration: 0.5, ease: "elastic.out(1, 0.3)" });
}

export function pop(el) {
  if (el && !reduce()) gsap.fromTo(el, { scale: 0.3, rotation: -20, opacity: 0 }, { scale: 1, rotation: 0, opacity: 1, duration: 0.4, ease: "back.out(2.5)" });
}

// Make one card draggable. `onDrop(target)` receives the drop zone under the
// pointer: an element with a `data-drop` attribute, or null.
export function makeDraggable(el, { onPress, onDrop, onClick }) {
  const [d] = Draggable.create(el, {
    type: "x,y",
    zIndexBoost: true,
    minimumMovement: 6,
    // Scroll the page when a card nears its edge, so a phone held sideways can
    // reach a table that is off screen.
    autoScroll: 1,
    onPress,
    onDrag() {
      highlight(dropAt(this, el));
    },
    onDragEnd() {
      highlight(null);
      onDrop(dropAt(this, el));
    },
    onClick,
  });
  return () => d.kill();
}

// Return the drop zone for a drag. Draggable reports the pointer in page
// coordinates, and `elementsFromPoint` takes viewport coordinates, so subtract
// the scroll first. Without this, a drop on a scrolled page hits the wrong spot.
function dropAt(drag, dragged) {
  let zone = null;
  for (const el of document.elementsFromPoint(drag.pointerX - scrollX, drag.pointerY - scrollY)) {
    if (dragged.contains(el)) continue;
    zone = el.closest("[data-drop]");
    if (zone) break;
  }
  if (zone && zone.dataset.drop !== "new") return zone;
  // The pointer is on empty felt or outside every zone. If the card itself
  // covers a group, join that group, because the player sees the card on it.
  const r = dragged.getBoundingClientRect();
  let most = 0.3 * r.width * r.height;
  for (const g of document.querySelectorAll(".group[data-gid][data-drop]")) {
    const b = g.getBoundingClientRect();
    const area = Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left)) * Math.max(0, Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top));
    if (area > most) [most, zone] = [area, g];
  }
  return zone;
}

function highlight(zone) {
  document.querySelectorAll(".target").forEach((z) => z.classList.remove("target"));
  if (zone) zone.classList.add("target");
}
