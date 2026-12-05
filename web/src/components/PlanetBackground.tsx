import AsteroidBeltPlanet, { BeltPlanetParams } from "@/components/ui/asteroid-belt-planet";

// Module constants, so the scene is not retuned on every render.
const IDLE: Partial<BeltPlanetParams> = {
  background: "#000000",
  ink: "#8ff6ff",
  center: [0.88, 0.3],
  size: 1.05,
  rocks: 3600,
  speed: 1,
};
const BUSY: Partial<BeltPlanetParams> = { ...IDLE, speed: 5 };

/** Decorative planet behind the page. The belt turns faster while agents work. */
export default function PlanetBackground({ busy }: { busy: boolean }) {
  return (
    <div className="planet" aria-hidden="true">
      <AsteroidBeltPlanet
        height="100vh"
        params={busy ? BUSY : IDLE}
        interactive={false}
        shatter={false}
        renderScale={0.75}
      />
    </div>
  );
}
