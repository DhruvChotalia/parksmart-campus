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
| P1, P4, P7, P10 | 3D | 2D | List |
| P2, P5, P8 | 2D | List | 3D |
| P3, P6, P9 | List | 3D | 2D |

Aim for 9–12 participants (a multiple of 3): students, at least one staff member and one person
unfamiliar with the campus (visitor persona).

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
| T3 | "You're visiting for an info session in Building K (CITE)." | Visitor profile, 10:30 AM peak | Picks P10 (1-min walk, short-term) or another lot payable by Honk |
| T4 | "You use a wheelchair and are going to the Library." | Accessible on, P2 set to *Almost full* | Picks a lot with accessible stalls free |
| T5 | "You've parked. Save where your car is." | Any | Car saved in the right lot |
| T6 | "Class is over. Find your way back to your car." | Any | Uses Find my car (List: My car tab) and follows the route or steps |
| T7 | "An alert just arrived. What should you do?" | Staff console: set the participant's lot to *Full* | Notices the alert and switches lots |

## Measures

- **Task success** (yes / with help / no)
- **Time on task** (start when the scenario is read, stop when they name the lot)
- **Errors**: picked an ineligible, full or closed lot; wrong building
- **SUS** questionnaire after each condition (below)
- **Preference**: "Which version would you use every day, and why?"
- Think-aloud notes: anything confusing, words they didn't understand

### System Usability Scale (1 = strongly disagree … 5 = strongly agree)

1. I think that I would like to use this system frequently.
2. I found the system unnecessarily complex.
3. I thought the system was easy to use.
4. I think that I would need the support of a technical person to be able to use this system.
5. I found the various functions in this system were well integrated.
6. I thought there was too much inconsistency in this system.
7. I would imagine that most people would learn to use this system very quickly.
8. I found the system very cumbersome to use.
9. I felt very confident using the system.
10. I needed to learn a lot of things before I could get going with this system.

Score: odd items → (answer − 1); even items → (5 − answer); sum × 2.5 → 0–100. Above 68 is above average.

## Results template

| Participant | Persona | Order | T1 time 3D | T1 time 2D | T1 time List | Errors 3D | Errors 2D | Errors List | SUS 3D | SUS 2D | SUS List | Preferred |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Student | 3D→2D→List | | | | | | | | | | |

In live mode, `occupancy_log` records the simulated state over time if you need to show what each
participant saw.

## Ethics

Get verbal consent, don't record names with results (use P1, P2…), and tell participants they can stop
at any time. It's the interface being tested, not them.
