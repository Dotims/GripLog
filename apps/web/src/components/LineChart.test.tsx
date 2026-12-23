import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { LineChart } from "./LineChart";

const kg = (value: number) => `${value} kg`;

describe("LineChart", () => {
  it("draws one line through every session and names the range for assistive tech", () => {
    const { container } = render(
      <LineChart
        title="Estimated 1RM"
        values={[100, 105, 112.5]}
        labels={["1 Sep", "15 Sep", "1 Oct"]}
        format={kg}
      />,
    );

    expect(
      screen.getByRole("img", {
        name: "Estimated 1RM over 3 sessions, from 100 kg on 1 Sep to 112.5 kg on 1 Oct.",
      }),
    ).toBeInTheDocument();

    const line = container.querySelector("path")!;
    expect(line.getAttribute("d")).toMatch(/^M[\d.]+,[\d.]+ L[\d.]+,[\d.]+ L[\d.]+,[\d.]+$/);
    expect(line).toHaveAttribute("fill", "none");
    // The latest value is the only one printed on the chart.
    expect(screen.getByTestId("chart-latest")).toHaveTextContent("112.5 kg");
  });

  it("prints the latest value on the side the line does not come from", () => {
    const labelStyle = (values: number[]) => {
      const { unmount } = render(
        <LineChart title="Volume" values={values} labels={values.map(String)} format={kg} />,
      );
      const { top, bottom } = screen.getByTestId("chart-latest").style;
      unmount();
      return { top, bottom };
    };

    // Rising: the line arrives from below, so the label goes above the last point.
    expect(labelStyle([100, 120])).toEqual({ top: "", bottom: expect.stringMatching(/%$/) });
    expect(labelStyle([120, 100])).toEqual({ top: expect.stringMatching(/%$/), bottom: "" });
  });

  it("offers the same numbers as a table", () => {
    render(
      <LineChart title="Volume" values={[4000, 4200]} labels={["1 Sep", "8 Sep"]} format={kg} />,
    );

    const rows = within(screen.getByRole("table", { name: "Volume by session" })).getAllByRole(
      "row",
    );
    expect(rows).toHaveLength(3);
    expect(rows[2]).toHaveTextContent("8 Sep4200 kg");
  });

  it("stays flat: no gradient fill under the line", () => {
    const { container } = render(
      <LineChart title="Volume" values={[1, 2]} labels={["a", "b"]} format={kg} />,
    );
    expect(container.querySelector("linearGradient, radialGradient")).toBeNull();
    expect(container.querySelectorAll("path")).toHaveLength(1);
  });

  it("describes a single session without a range", () => {
    render(<LineChart title="Top weight" values={[80]} labels={["3 Mar"]} format={kg} />);
    expect(screen.getByRole("img", { name: "Top weight: 80 kg on 3 Mar." })).toBeInTheDocument();
  });

  it("says so when there is nothing to draw", () => {
    const { container } = render(
      <LineChart title="Estimated 1RM" values={[]} labels={[]} format={kg} />,
    );
    expect(screen.getByText("Nothing logged for this metric yet.")).toBeInTheDocument();
    expect(container.querySelector("svg")).toBeNull();
  });
});
