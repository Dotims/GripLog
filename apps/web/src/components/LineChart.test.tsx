import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { LineChart, type ChartSession } from "./LineChart";

const kg = (value: number) => `${value} kg`;

// Midday, so the day is the same in every time zone a test might run in.
const on = (date: string, value: number): ChartSession => ({
  date: `${date}T12:00:00.000Z`,
  value,
});

const rising = [on("2026-11-01", 100), on("2026-11-15", 105), on("2026-12-01", 112.5)];

const texts = (container: HTMLElement, selector: string) =>
  [...container.querySelectorAll(selector)].map((item) => item.textContent);

const reading = () => screen.getByTestId("chart-reading");

/** jsdom lays nothing out, so the plot is given the box a browser would measure. */
function plot() {
  const box = screen.getByTestId("chart-plot");
  box.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 240 }) as DOMRect;
  return box;
}

describe("LineChart", () => {
  it("draws one line through every session and names the range for assistive tech", () => {
    const { container } = render(<LineChart title="Estimated 1RM" sessions={rising} format={kg} />);

    expect(
      screen.getByRole("img", {
        name: "Estimated 1RM over 3 sessions, from 100 kg on 1 Nov 2026 to 112.5 kg on 1 Dec 2026. 2 of them set a personal record.",
      }),
    ).toBeInTheDocument();

    const line = container.querySelector("path")!;
    expect(line.getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+ L[\d.]+,[\d.]+ L[\d.]+,[\d.]+$/);
    expect(line).toHaveAttribute("fill", "none");
  });

  it("puts round values with their unit on the y axis and dates on the x axis", () => {
    const { container } = render(<LineChart title="Estimated 1RM" sessions={rising} format={kg} />);

    // The first entry only holds the column's width.
    expect(texts(container, '[data-axis="y"] span').slice(1)).toEqual([
      "100 kg",
      "105 kg",
      "110 kg",
      "115 kg",
    ]);
    expect(container.querySelectorAll("svg line")).toHaveLength(4);
    expect(texts(container, '[data-axis="x"] span')).toEqual([
      "1 Nov",
      "11 Nov",
      "21 Nov",
      "1 Dec",
    ]);
  });

  it("names the year on the x axis once the sessions span most of one", () => {
    const { container } = render(
      <LineChart
        title="Volume"
        sessions={[on("2025-11-01", 4000), on("2026-11-01", 4200)]}
        format={kg}
      />,
    );

    const labels = texts(container, '[data-axis="x"] span');
    expect(labels[0]).toBe("Nov 2025");
    expect(labels.at(-1)).toBe("Nov 2026");
  });

  it("places sessions by their date, not by their order", () => {
    const { container } = render(
      <LineChart
        title="Volume"
        sessions={[on("2026-11-21", 3), on("2026-11-01", 1), on("2026-11-11", 2)]}
        format={kg}
      />,
    );

    const xs = [
      ...container
        .querySelector("path")!
        .getAttribute("d")!
        .matchAll(/[ML]([\d.]+),/g),
    ];
    expect(xs.map((match) => Number(match[1]))).toEqual([12, 320, 628]);
    expect(within(reading()).getByText("3 kg")).toBeInTheDocument();
  });

  it("reads the latest session until the pointer picks another one", async () => {
    render(<LineChart title="Estimated 1RM" sessions={rising} format={kg} />);

    expect(reading()).toHaveTextContent("112.5 kg1 Dec 2026Personal record");
    expect(screen.queryByTestId("chart-crosshair")).toBeNull();

    // Anywhere near the left edge is the first session: the pointer aims at a date, not at the line.
    await userEvent.pointer({ target: plot(), coords: { clientX: 40, clientY: 200 } });
    expect(reading()).toHaveTextContent("100 kg1 Nov 2026");
    expect(reading()).not.toHaveTextContent("Personal record");
    expect(screen.getByTestId("chart-crosshair")).toBeInTheDocument();
    expect(screen.getByTestId("chart-point").style.left).toBe("1.88%");

    await userEvent.unhover(plot());
    expect(reading()).toHaveTextContent("112.5 kg1 Dec 2026");
    expect(screen.queryByTestId("chart-crosshair")).toBeNull();
  });

  it("walks the sessions from the keyboard and says each one to a screen reader", async () => {
    render(<LineChart title="Estimated 1RM" sessions={rising} format={kg} />);
    const slider = screen.getByRole("slider", { name: "Estimated 1RM, session by session" });

    await userEvent.tab();
    expect(slider).toHaveFocus();
    expect(slider).toHaveAttribute("aria-valuetext", "1 Dec 2026: 112.5 kg, personal record");
    expect(screen.getByTestId("chart-crosshair")).toBeInTheDocument();

    // What an arrow key does to a range input in a browser.
    fireEvent.change(slider, { target: { value: "0" } });
    expect(slider).toHaveAttribute("aria-valuetext", "1 Nov 2026: 100 kg");
    expect(reading()).toHaveTextContent("100 kg1 Nov 2026");

    await userEvent.tab();
    expect(reading()).toHaveTextContent("112.5 kg1 Dec 2026");
    expect(screen.queryByTestId("chart-crosshair")).toBeNull();
  });

  it("lets the keyboard take over from a reading the pointer left up", async () => {
    render(<LineChart title="Estimated 1RM" sessions={rising} format={kg} />);
    await userEvent.pointer({ target: plot(), coords: { clientX: 40, clientY: 200 } });
    expect(reading()).toHaveTextContent("100 kg1 Nov 2026");

    await userEvent.tab();
    expect(reading()).toHaveTextContent("112.5 kg1 Dec 2026");
    fireEvent.change(screen.getByRole("slider"), { target: { value: "1" } });
    expect(reading()).toHaveTextContent("105 kg15 Nov 2026Personal record");
  });

  it("marks only the sessions that beat every earlier one", () => {
    render(
      <LineChart
        title="Top weight"
        sessions={[
          on("2026-11-01", 100),
          on("2026-11-08", 120),
          on("2026-11-15", 110),
          on("2026-11-22", 120),
        ]}
        format={kg}
      />,
    );

    expect(screen.getAllByTestId("chart-record")).toHaveLength(1);
    expect(screen.getByText("Sessions that set a personal record")).toBeInTheDocument();
    // Matching the old best is not a record, so the latest session is drawn in the plain colour.
    expect(screen.getByTestId("chart-point").className).toContain("bg-accent");
  });

  it("leaves the record key out when no session set one", () => {
    render(
      <LineChart
        title="Volume"
        sessions={[on("2026-11-01", 4200), on("2026-11-08", 4000)]}
        format={kg}
      />,
    );

    expect(screen.queryByTestId("chart-record")).toBeNull();
    expect(screen.queryByText("Sessions that set a personal record")).toBeNull();
  });

  it("offers the same numbers as a table", () => {
    render(<LineChart title="Estimated 1RM" sessions={rising} format={kg} />);

    const rows = within(
      screen.getByRole("table", { name: "Estimated 1RM by session" }),
    ).getAllByRole("row");
    expect(rows.map((row) => row.textContent)).toEqual([
      "DateEstimated 1RMPersonal record",
      "1 Nov 2026100 kgNo",
      "15 Nov 2026105 kgYes",
      "1 Dec 2026112.5 kgYes",
    ]);
  });

  it("stays flat: no gradient fill under the line", () => {
    const { container } = render(<LineChart title="Volume" sessions={rising} format={kg} />);
    expect(container.querySelector("linearGradient, radialGradient")).toBeNull();
    expect(container.querySelectorAll("path")).toHaveLength(1);
  });

  it("describes a single session without a range, and has nothing to walk", () => {
    render(<LineChart title="Top weight" sessions={[on("2026-03-03", 80)]} format={kg} />);

    expect(
      screen.getByRole("img", { name: "Top weight: 80 kg on 3 Mar 2026." }),
    ).toBeInTheDocument();
    expect(reading()).toHaveTextContent("80 kg3 Mar 2026");
    expect(screen.queryByRole("slider")).toBeNull();
  });

  it("keeps its reading inside a series that got shorter", async () => {
    const { rerender } = render(<LineChart title="Volume" sessions={rising} format={kg} />);
    await userEvent.pointer({ target: plot(), coords: { clientX: 630, clientY: 20 } });
    expect(reading()).toHaveTextContent("112.5 kg");

    rerender(<LineChart title="Volume" sessions={rising.slice(0, 2)} format={kg} />);
    expect(reading()).toHaveTextContent("105 kg15 Nov 2026");
  });

  it("says so when there is nothing to draw", () => {
    const { container } = render(<LineChart title="Estimated 1RM" sessions={[]} format={kg} />);
    expect(screen.getByText("Nothing logged for this metric yet.")).toBeInTheDocument();
    expect(container.querySelector("svg")).toBeNull();
  });
});
