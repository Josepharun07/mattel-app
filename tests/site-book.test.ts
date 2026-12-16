import { describe, expect, it } from "vitest";
import { equipmentLogError, hireCost, paymentRequestError } from "@/lib/site/book";

describe("site book", () => {
  it("prices hire and rejects an empty equipment log", () => {
    expect(hireCost({ id: "1", machineName: "JCB", ownership: "HIRED", operatorName: "", siteName: "", logDate: "", openingReading: 0, closingReading: 4, runHours: 4, idleHours: 1, fuelLitres: 20, hireRate: 1500, breakdown: "" })).toBe(6000);
    expect(equipmentLogError({ machineName: " ", ownership: "HIRED", operatorName: "", siteName: "", logDate: "", openingReading: 0, closingReading: 0, runHours: 0, idleHours: 0, fuelLitres: 0, hireRate: 0, breakdown: "" })).toBeTruthy();
  });

  it("requires a payee, purpose, and amount", () => {
    expect(paymentRequestError({ payee: "", amount: 10, purpose: "Fuel", costCode: "", requestedBy: "" })).toBeTruthy();
    expect(paymentRequestError({ payee: "Yard", amount: 10, purpose: "Fuel", costCode: "", requestedBy: "" })).toBeNull();
  });
});
