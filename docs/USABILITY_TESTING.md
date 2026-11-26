# Usability testing kit (Week 8)

Research question from our proposal: *How can a campus parking interface help students, staff, and
visitors find suitable parking more efficiently while reducing confusion and unnecessary driving?*

## What we compare

| Condition | How to set it up |
| --- | --- |
| **3D map** + list | Map toggle → 3D |
| **2D map** + list | Map toggle → 2D |
| **List only** (no map) | Map toggle → List |
| Map-first vs destination-first (optional) | Start each task with or without typing a destination |

**List only** is the Figma screen flow (home → search → destination → results → lot → spot → save →
walk → find my car) built on the same store, data, ranking, occupancy simulation, alerts and staff
console as the map conditions. Where the maps draw the walking route as a line, the list turns the
same route into numbered text steps; where you tap a stall on the map to save it, the list uses row
and stall pickers pre-filled with the same suggested stall. Every number a participant sees is the
same in all three conditions, so differences come from the presentation, not the prototype's maturity.

Use a **within-subjects** design (every participant tries all three conditions) and rotate the order
with a Latin square to cancel out learning effects:

| Participant | 1st | 2nd | 3rd |
| --- | --- | --- | --- |
| P1, P4 | 3D | 2D | List |
| P2, P5 | 2D | List | 3D |
| P3, P6 | List | 3D | 2D |

We plan for 6 participants, so each order is used twice. Include at least one person who doesn't know
the campus.

## Facilitator setup

1. Open the **staff console** (`/#/admin`) on the facilitator laptop.
2. Before each task, click the scenario preset and apply any listed override. In live mode this
   updates every participant device at once.
3. Clear the participant's saved car (× on the car card) between sessions.

## Tasks

The campus is Seneca's Newnham Campus, traced from the official campus map. Permit rules follow
Seneca's: Term/Weekly permits in Lots 1, 3, 4, 5, 7 and the Parking Garage; Lots 2 and 10 are
short-term (Honk Zone 3801). "Visitor" in the app means paying by phone with Honk. P6 and P8 are
modelled as Faculty/Staff, which is an assumption.

| # | Scenario (read aloud) | Setup | Success = |
| --- | --- | --- | --- |
| T1 | "You're a student with a 9:00 class in Building D. Find where to park." | 8:45 AM rush | Picks P3 or P4 (2-min walk), or another eligible lot with space |
| T2 | "You have a term permit and a class in Building K (CITE). P10 is right beside it. Can you park there?" | same | Recognises P10 is short-term (Honk Zone 3801) and term permits aren't valid, without help |
| T3 | "You've parked. Save where your car is." | Any | Car saved in the right lot |
| T4 | "Class is over. Find your way back to your car." | Any | Uses Find my car (List: My car tab) and follows the route or steps |
| T5 | "An alert just arrived. What should you do?" | Staff console: set the participant's lot to *Full* | Notices the alert and switches lots |

## Measures

Record these in the tracker spreadsheet (kept locally in `study/`, not on GitHub). It uses the same
weights as the team's metrics sample.

- **Task completion**: 1 = done alone, 0.5 = needed a hint, 0 = failed or hit 300 s
- **Time on task** (seconds): from the end of reading the task to their answer
- **Errors**: picked an ineligible, full or closed lot; wrong building; car saved in the wrong lot
- **Lostness**: count screens visited (S) and different screens (N); the sheet calculates
  √[(N/S − 1)² + (R/N − 1)²] with R = shortest path. Under 0.4 is fine, over 0.5 is lost.
- **Preference** at the end: "Which version would you use every day, and why?"

In live mode, `occupancy_log` records the simulated state over time if you need to show what each
participant saw.

## Ethics

Get verbal consent, don't record names with results (use P1, P2…), and tell participants they can stop
at any time. It's the interface being tested, not them.
