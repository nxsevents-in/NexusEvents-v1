# NexusEvents

A platform for discovering, hosting, and attending events. This document is the shared glossary for the domain — what the words mean, not how the code is built.

## Language

**Event**:
The normalized, canonical shape of an event as consumed across the app — with derived facts like whether it is virtual, whether it is free, and its current attendee count already resolved. Distinct from the raw database row, which uses different names and lacks the derived facts.
_Avoid_: event row, event record (those refer to the raw persisted form)

**Events repository**:
The read model for discovering events — the single source of truth callers use to ask for events (featured, by category, recommended, or a person's own). It holds event facts and a person's **Role** in each event, and nothing about payment or registration state.
_Avoid_: event service, event store

**Role**:
A person's relationship to an event: `creator`, `host`, or `attendee`. When more than one applies, `creator` takes precedence over `host`, which takes precedence over `attendee`.

**Registration**:
The act and record of a person signing up for an event, together with any payment state. This is a separate domain from the **Events repository** — event discovery never carries a person's registration or payment status. (Not yet modelled in code.)
_Avoid_: RSVP, booking, ticket (a ticket is the artifact issued after registration, not the registration itself)
