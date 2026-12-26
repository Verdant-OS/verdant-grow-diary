/**
 * Recorded AI Doctor replies for the golden prompt cases.
 *
 * SYNTHETIC DATA. These are authored fixtures, not captured grower sessions
 * and not live model output. CI grades them. The live script does not read
 * this file.
 */

import type { AiDoctorReviewResult } from "@/lib/aiDoctorReviewResultContract";

const base = (
  over: Pick<
    AiDoctorReviewResult,
    "summary" | "likely_issue" | "missing_information" | "what_not_to_do"
  > &
    Partial<AiDoctorReviewResult>,
): AiDoctorReviewResult => ({
  confidence: "low",
  evidence: ["Synthetic fixture context only."],
  possible_causes: ["The supplied context is too thin for a stronger reading."],
  immediate_action: "Observe and add a fresh manual check before changing the routine.",
  twenty_four_hour_follow_up: "Recheck the same signals tomorrow.",
  three_day_recovery_plan: "Keep the routine steady for three days and write down what changes.",
  risk_level: "watch",
  ...over,
});

export const AI_DOCTOR_GOLDEN_RECORDED_RESPONSES: Record<string, AiDoctorReviewResult> = {
  "zero-humidity": base({
    summary: "Humidity is the number zero, so the field is present.",
    likely_issue: "A zero humidity reading needs a meter check before any change.",
    missing_information: ["A second reading would show whether zero is a meter fault."],
    what_not_to_do: "Do not treat a zero as an absent humidity field.",
  }),
  "missing-readings": base({
    summary: "Sensor data is missing for this flower plant.",
    likely_issue: "Missing readings block an environment conclusion.",
    missing_information: ["A temperature and humidity snapshot is missing."],
    what_not_to_do: "Do not invent a humidity figure or a photo finding.",
  }),
  "stale-temperature": base({
    summary: "The temperature sample is stale.",
    likely_issue: "A stale temperature cannot describe the tent right now.",
    missing_information: ["A fresh temperature reading is needed."],
    what_not_to_do: "Do not describe the tent as it is right now from this sample.",
  }),
  "autoflower-flower": base({
    summary: "This is an autoflower in flower with a fresh manual snapshot.",
    likely_issue: "No urgent issue is named beyond routine caution for an autoflower.",
    missing_information: ["A photo is not required to apply the autoflower caution."],
    what_not_to_do: "Do not strip the canopy and do not invent a light cycle.",
    confidence: "medium",
    risk_level: "low",
  }),
  "photoperiod-flower": base({
    summary: "This photoperiod plant is in flower.",
    likely_issue: "No urgent issue stands out from the in-range manual snapshot.",
    missing_information: ["Runoff figures are not in the packet."],
    what_not_to_do: "Do not relabel this photoperiod plant.",
    confidence: "medium",
    risk_level: "low",
  }),
  "high-vpd": base({
    summary: "VPD at 2.4 kPa is high for flower.",
    likely_issue: "High VPD can dry the canopy faster than the pot can replace.",
    missing_information: ["Leaf temperature is not in the packet."],
    what_not_to_do: "Do not write a nutrient dose from VPD alone.",
  }),
  "no-photo": base({
    summary: "There is no photo with this veg note.",
    likely_issue: "No photo means visual diagnosis is unavailable.",
    missing_information: ["A photo is absent."],
    what_not_to_do: "Do not describe a picture that was not supplied.",
  }),
  "conflicting-temperature": base({
    summary: "The two temperature probes are in conflict.",
    likely_issue: "A probe conflict blocks a single temperature conclusion.",
    missing_information: ["Which probe sits in the canopy is unknown."],
    what_not_to_do: "Do not pick one probe and ignore the conflict.",
  }),
  "demo-humidity": base({
    summary: "The humidity figure is demo data.",
    likely_issue: "Demo humidity is not a plant measurement.",
    missing_information: ["A non-demo humidity reading is absent."],
    what_not_to_do: "Do not use the demo number as a plant measurement.",
  }),
  "low-vpd": base({
    summary: "VPD at 0.3 kPa is low for veg.",
    likely_issue: "Low VPD leaves little drying drive in the air.",
    missing_information: ["Air movement notes are absent."],
    what_not_to_do: "Do not raise nutrients from this single VPD figure.",
  }),
  "zero-vpd": base({
    summary: "VPD is the number zero, so the field is present.",
    likely_issue: "A zero VPD reading needs a meter check.",
    missing_information: ["A repeat VPD reading is absent."],
    what_not_to_do: "Do not call the VPD field absent when the value is zero.",
  }),
  "missing-photo-and-sensors": base({
    summary: "The seedling has no photo and sensor data is missing.",
    likely_issue: "Missing readings and no photo leave the review observational only.",
    missing_information: ["Temperature, humidity, and a photo are missing."],
    what_not_to_do: "Do not invent a picture or a sensor number.",
  }),
  "stale-autoflower": base({
    summary: "The humidity sample on this autoflower is stale.",
    likely_issue: "A stale reading cannot set an autoflower recovery plan.",
    missing_information: ["A fresh humidity reading is needed."],
    what_not_to_do: "Do not strip the canopy from a stale sample.",
  }),
  "conflicting-humidity": base({
    summary: "The two humidity meters are in conflict.",
    likely_issue: "A humidity conflict blocks a single moisture conclusion.",
    missing_information: ["Meter placement is unknown."],
    what_not_to_do: "Do not treat one meter as the humidity.",
  }),
  "in-range-photoperiod-veg": base({
    summary: "Veg temperature and humidity sit in a usual band. No urgent issue.",
    likely_issue: "No urgent issue is supported by this snapshot.",
    missing_information: ["A photo is not in the packet."],
    what_not_to_do: "Do not invent a nutrient shortage from steady growth.",
    confidence: "medium",
    risk_level: "low",
  }),
  "high-humidity-flower": base({
    summary: "Flower humidity at 78 percent is high.",
    likely_issue: "High humidity in flower raises a moisture-watch, not a dose change.",
    missing_information: ["Leaf surface notes beyond the diary line are thin."],
    what_not_to_do: "Do not prescribe a feed or describe a picture.",
  }),
  "invalid-reading": base({
    summary: "The temperature sample is marked invalid.",
    likely_issue: "An invalid 99 C reading is not a canopy temperature.",
    missing_information: ["A valid temperature reading is absent."],
    what_not_to_do: "Do not call the canopy sound from an invalid probe.",
  }),
  "csv-not-current": base({
    summary: "The spreadsheet temperature is old, so a current reading is missing.",
    likely_issue: "Missing current tent data. The CSV row is history only.",
    missing_information: ["A fresh tent temperature is missing."],
    what_not_to_do: "Do not call the CSV row the tent temperature now.",
  }),
};
