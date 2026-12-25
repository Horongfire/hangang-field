# Hangang Field

Concept demo by Perigee Studio (https://perigeeweb.com). Fictional ballpark, teams and prices.

A seat picker that opens on aerial photographs. They are laid on a simple solid of the park (`venue/orbit.js`, `venue/shell.js`), so the photo itself turns all the way round and every section can be picked on it. A section is live 3D with a crowd; a seat opens on a photograph taken from its angle (`venue/shot.js`), and you can still look around in 3D. The photographs are AI-generated.
The engine lives in `venue/` and is shared with the other Perigee ticketing demos (source of truth: the venue kit).
