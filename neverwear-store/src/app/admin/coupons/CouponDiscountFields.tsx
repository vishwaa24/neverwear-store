"use client";

import { useState } from "react";

export default function CouponDiscountFields({ initialType, initialValue }: { initialType: "PERCENT" | "AMOUNT"; initialValue: number | "" }) {
  const [type, setType] = useState(initialType);
  return (
    <>
      <label>Discount type
        <select name="discountType" value={type} onChange={(event) => setType(event.target.value as "PERCENT" | "AMOUNT")}>
          <option value="PERCENT">Percentage</option>
          <option value="AMOUNT">Fixed amount (₹)</option>
        </select>
      </label>
      <label>Discount value ({type === "AMOUNT" ? "₹" : "%"})
        <input
          name="value"
          type="number"
          min={type === "PERCENT" ? "1" : "0.01"}
          max={type === "AMOUNT" ? "1000000" : "100"}
          step={type === "AMOUNT" ? "0.01" : "1"}
          required
          defaultValue={initialValue}
          placeholder={type === "AMOUNT" ? "e.g. 200" : "e.g. 10"}
        />
      </label>
    </>
  );
}
