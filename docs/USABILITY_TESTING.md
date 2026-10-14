# Usability testing kit (Week 8)

Research question from our proposal: *How can a campus parking interface help students, staff, and
visitors find suitable parking more efficiently while reducing confusion and unnecessary driving?*

## What we compare

| Condition | How to set it up |
| --- | --- |
| **3D map** + list | Map toggle → 3D |
| **2D map** + list | Map toggle → 2D |
| Map-first vs destination-first (optional) | Start each task with or without typing a destination |

Use a **within-subjects** design (every participant tries both maps) and swap which map comes first
for every other participant to cancel out learning effects. Aim for 8–10 participants: students,
at least one staff member and one person unfamiliar with the campus (visitor persona).

## Facilitator setup

1. Open the **staff console** (`/#/admin`) on the facilitator laptop.
2. Before each task, click the scenario preset and apply any listed override. In live mode this
   updates every participant device at once.
3. Clear the participant's saved car (× on the car card) between sessions.

## Tasks

| # | Scenario (read aloud) | Setup | Success = |
| --- | --- | --- | --- |
| T1 | "You're a student with a 9:00 class in Academic Hall. Find where to park." | 8:45 AM rush | Picks Lot B or another eligible lot with space |
| T2 | "Lot C looks closest. Can you park there?" | same | Recognises the permit restriction without help |
| T3 | "You're visiting for a campus tour at the Welcome Centre." | Visitor profile, 10:30 AM peak | Picks Lot D or E (visitor lots) |
| T4 | "You use a wheelchair and are going to the Library." | Accessible on, Lot F set to *Almost full* | Picks a lot with accessible stalls free |
| T5 | "You've parked. Save where your car is." | Any | Car saved in the right lot |
| T6 | "Class is over. Find your way back to your car." | Any | Uses Find my car and follows the route |
| T7 | "An alert just arrived. What should you do?" | Staff console: set the participant's lot to *Full* | Notices the alert and switches lots |

## Measures

- **Task success** (yes / with help / no)
- **Time on task** (start when the scenario is read, stop when they name the lot)
- **Errors**: picked an ineligible, full or closed lot; wrong building
- **SUS** questionnaire after each map condition (below)
- **Preference**: "Which map would you use every day, and why?"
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

| Participant | Persona | First map | T1 time 3D | T1 time 2D | Errors 3D | Errors 2D | SUS 3D | SUS 2D | Preferred |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| P1 | Student | 3D | | | | | | | |

In live mode, `occupancy_log` records the simulated state over time if you need to show what each
participant saw.

## Ethics

Get verbal consent, don't record names with results (use P1, P2…), and tell participants they can stop
at any time. It's the interface being tested, not them.
