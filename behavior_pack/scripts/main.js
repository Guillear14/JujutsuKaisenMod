// ============================================================
//  JUJUTSU KAISEN ADD-ON — Script Principal (main.js)
//  Módulo: @minecraft/server v1.14.0+
// ============================================================

import { world, system, EquipmentSlot } from "@minecraft/server";

// --- Constantes Globales ---
const SCOREBOARD_NAME = "CursedEnergy";
const MAX_ENERGY = 100;
const REGEN_AMOUNT = 1;
const TICKS_PER_SECOND = 20;
const cooldowns = new Map();

// --- Helpers ---
function ensureScoreboard() {
    let obj = world.scoreboard.getObjective(SCOREBOARD_NAME);
    if (!obj) obj = world.scoreboard.addObjective(SCOREBOARD_NAME, "Energía Maldita");
    return obj;
}

function getEnergy(player, obj) {
    try {
        const s = obj.getScore(player);
        return (s === undefined || isNaN(s)) ? MAX_ENERGY : s;
    } catch { return MAX_ENERGY; }
}

function getMainhand(player) {
    const eq = player.getComponent("equippable");
    return eq ? eq.getEquipmentSlot(EquipmentSlot.Mainhand) : undefined;
}

function checkCD(pid, key, secs) {
    const now = Date.now(), last = cooldowns.get(`${pid}_${key}`) ?? 0;
    const diff = now - last, ms = secs * 1000;
    return diff < ms ? { cd: true, rem: Math.ceil((ms - diff) / 1000) } : { cd: false, rem: 0 };
}

function setCD(pid, key) { cooldowns.set(`${pid}_${key}`, Date.now()); }

function viewDir(player) {
    const r = player.getRotation();
    const y = (r.y * Math.PI) / 180, p = (r.x * Math.PI) / 180;
    return { x: -Math.sin(y) * Math.cos(p), y: -Math.sin(p), z: Math.cos(y) * Math.cos(p) };
}

function behind(player, dist) {
    const r = player.getRotation(), y = (r.y * Math.PI) / 180;
    return { x: player.location.x + Math.sin(y) * dist, y: player.location.y, z: player.location.z - Math.cos(y) * dist };
}


// ============================================================
//  SISTEMA DE ENERGÍA MALDITA (Scoreboard + Regen + HUD)
// ============================================================

system.runInterval(() => {
    const obj = ensureScoreboard();
    for (const player of world.getAllPlayers()) {
        let e = getEnergy(player, obj);
        if (e < MAX_ENERGY) { e = Math.min(e + REGEN_AMOUNT, MAX_ENERGY); }
        obj.setScore(player, e);
        player.onScreenDisplay.setActionBar(`§3[ §bEnergía Maldita: §f${e} §7/ §f${MAX_ENERGY} §3]`);
    }
}, TICKS_PER_SECOND);


// ============================================================
//  EVENTO: USO DE ÍTEMS (world.afterEvents.itemUse)
// ============================================================

world.afterEvents.itemUse.subscribe((event) => {
    const player = event.source;
    const itemId = event.itemStack.typeId;
    if (player.typeId !== "minecraft:player") return;

    switch (itemId) {
        case "jjk:yuta_katana":    handleKatana(player);       break;
        case "jjk:sukuna_finger":  handleSukunaFinger(player);  break;
        case "jjk:hollow_purple_item": handleHollowPurple(player); break;
        case "jjk:promise_ring":   handlePromiseRing(player);   break;
    }
});

// ── Katana de Yuta: Consume 10 EC → Fuerza II + Velocidad I (15s) ──
function handleKatana(player) {
    const cd = checkCD(player.id, "katana", 20);
    if (cd.cd) { player.onScreenDisplay.setActionBar(`§c[ Enfriamiento: §f${cd.rem}s §c]`); return; }

    system.run(() => {
        const obj = ensureScoreboard();
        const e = getEnergy(player, obj);
        if (e < 10) {
            player.onScreenDisplay.setActionBar(`§c[ Energía insuficiente: §f${e}§c/§f10 §c]`);
            player.dimension.playSound("note.bass", player.location, { volume: 0.5, pitch: 0.5 });
            return;
        }
        obj.setScore(player, e - 10);
        setCD(player.id, "katana");

        const t = 15 * TICKS_PER_SECOND;
        player.addEffect("strength", t, { amplifier: 1, showParticles: true });  // Fuerza II
        player.addEffect("speed", t, { amplifier: 0, showParticles: true });     // Velocidad I

        const loc = player.location, dim = player.dimension;
        dim.playSound("mob.wither.spawn", loc, { volume: 0.4, pitch: 1.5 });
        dim.playSound("random.totem", loc, { volume: 0.6, pitch: 0.8 });
        dim.spawnParticle("minecraft:totem_particle", { x: loc.x, y: loc.y + 1, z: loc.z });
        dim.spawnParticle("minecraft:critical_hit_emitter", { x: loc.x, y: loc.y + 1, z: loc.z });

        player.onScreenDisplay.setActionBar("§5⚔ §d¡Energía Maldita canalizada! §5⚔");
        player.sendMessage("§5[Canalización] §d¡Energía Maldita canalizada! Fuerza y Velocidad activas.");
    });
}

// ── Dedo de Sukuna: Regen II + Náuseas I (10s) + Sonido Wither ──
function handleSukunaFinger(player) {
    system.run(() => {
        const t = 10 * TICKS_PER_SECOND;
        player.addEffect("regeneration", t, { amplifier: 1, showParticles: true }); // Regen II
        player.addEffect("nausea", t, { amplifier: 0, showParticles: false });       // Náuseas I

        const loc = player.location, dim = player.dimension;
        dim.playSound("mob.wither.spawn", loc, { volume: 1.0, pitch: 0.5 });
        dim.playSound("mob.wither.ambient", loc, { volume: 0.6, pitch: 0.8 });
        dim.spawnParticle("minecraft:huge_explosion_emitter", { x: loc.x, y: loc.y + 1, z: loc.z });
        dim.spawnParticle("minecraft:critical_hit_emitter", { x: loc.x, y: loc.y + 1, z: loc.z });

        player.onScreenDisplay.setActionBar("§4🔥 §cHas consumido un Dedo de Sukuna §4🔥");
        player.sendMessage("§4[Rey de las Maldiciones] §cHas consumido un dedo... Sientes la energía maldita recorrer tu cuerpo.");
    });
}

// ── Vacío Púrpura: Consume 30 EC → Rayo destructor 3x3, 40 bloques ──
function handleHollowPurple(player) {
    const cd = checkCD(player.id, "hp", 30);
    if (cd.cd) { player.onScreenDisplay.setActionBar(`§5[ Vacío Púrpura: §f${cd.rem}s §5]`); return; }

    system.run(() => {
        const obj = ensureScoreboard();
        const e = getEnergy(player, obj);
        if (e < 30) {
            player.onScreenDisplay.setActionBar(`§5[ Energía insuficiente: §f${e}§5/§f30 §5]`);
            player.dimension.playSound("note.bass", player.location, { volume: 0.5, pitch: 0.5 });
            return;
        }
        obj.setScore(player, e - 30);
        setCD(player.id, "hp");

        const DIST = 40, RAD = 1, DMG = 50;
        const IMMUNE = new Set(["minecraft:bedrock","minecraft:end_portal_frame","minecraft:end_portal",
            "minecraft:command_block","minecraft:chain_command_block","minecraft:repeating_command_block",
            "minecraft:barrier","minecraft:structure_block","minecraft:structure_void"]);

        const dir = viewDir(player);
        const dim = player.dimension;
        const start = player.getHeadLocation();
        dim.playSound("ambient.weather.thunder", start, { volume: 1.5, pitch: 0.3 });
        dim.playSound("random.explode", start, { volume: 1.0, pitch: 0.4 });

        const hit = new Set();
        for (let s = 2; s <= DIST; s++) {
            const cx = start.x + dir.x * s, cy = start.y + dir.y * s, cz = start.z + dir.z * s;

            // Destruir bloques 3x3
            for (let ox = -RAD; ox <= RAD; ox++)
                for (let oy = -RAD; oy <= RAD; oy++)
                    for (let oz = -RAD; oz <= RAD; oz++) {
                        try {
                            const b = dim.getBlock({ x: Math.floor(cx+ox), y: Math.floor(cy+oy), z: Math.floor(cz+oz) });
                            if (b && b.isValid() && b.typeId !== "minecraft:air" && !IMMUNE.has(b.typeId))
                                b.setType("minecraft:air");
                        } catch {}
                    }

            // Dañar entidades
            try {
                for (const ent of dim.getEntities({ location: { x: cx, y: cy, z: cz }, maxDistance: 3 })) {
                    if (ent.id === player.id || hit.has(ent.id)) continue;
                    try { ent.applyDamage(DMG, { cause: "magic", damagingEntity: player }); hit.add(ent.id); } catch {}
                }
            } catch {}

            // Partículas cada 2 bloques
            if (s % 2 === 0) {
                try {
                    dim.spawnParticle("minecraft:sonic_explosion", { x: cx, y: cy, z: cz });
                    dim.spawnParticle("minecraft:dragon_breath_trail", { x: cx, y: cy, z: cz });
                } catch {}
            }
        }

        // Explosión final
        const ex = start.x + dir.x * DIST, ey = start.y + dir.y * DIST, ez = start.z + dir.z * DIST;
        try {
            dim.spawnParticle("minecraft:huge_explosion_emitter", { x: ex, y: ey, z: ez });
            dim.playSound("random.explode", { x: ex, y: ey, z: ez }, { volume: 2.0, pitch: 0.3 });
        } catch {}

        player.onScreenDisplay.setActionBar("§5✦ §d虚式「茈」§5 — §fVacío Púrpura §5✦");
        player.sendMessage("§5[Técnica Hueca] §d¡Vacío Púrpura activado!");
    });
}

// ── Anillo de Promesa: Genera Rika detrás del jugador y la domestica ──
function handlePromiseRing(player) {
    system.run(() => {
        const dim = player.dimension;
        const spawnLoc = behind(player, 2.5);

        // Consumir el anillo
        const mh = getMainhand(player);
        if (mh && mh.hasItem()) {
            const item = mh.getItem();
            if (item.typeId === "jjk:promise_ring") {
                mh.setItem(item.amount > 1 ? (item.amount--, item) : undefined);
            }
        }

        dim.playSound("mob.wither.spawn", player.location, { volume: 0.8, pitch: 0.7 });
        dim.playSound("ambient.weather.thunder", player.location, { volume: 1.0, pitch: 0.6 });
        dim.spawnParticle("minecraft:huge_explosion_emitter", { x: spawnLoc.x, y: spawnLoc.y + 1, z: spawnLoc.z });

        const rika = dim.spawnEntity("jjk:rika_entity", spawnLoc);
        const tameable = rika.getComponent("tameable");
        if (tameable) tameable.tame(player);
        rika.nameTag = "§5Rika";

        dim.spawnParticle("minecraft:totem_particle", { x: spawnLoc.x, y: spawnLoc.y + 1, z: spawnLoc.z });
        dim.playSound("mob.enderdragon.growl", spawnLoc, { volume: 0.6, pitch: 1.4 });

        player.onScreenDisplay.setActionBar("§5👁 §dRika ha sido invocada §5👁");
        player.sendMessage("§5[Maldición Especial] §dRika se manifiesta para protegerte.");
    });
}


// ============================================================
//  EVENTO: GOLPEO DE ENTIDADES (world.afterEvents.entityHitEntity)
// ============================================================

world.afterEvents.entityHitEntity.subscribe((event) => {
    const attacker = event.damagingEntity;
    const victim = event.hitEntity;
    if (!attacker || attacker.typeId !== "minecraft:player") return;

    const mh = getMainhand(attacker);
    const hasItem = mh ? mh.hasItem() : false;
    const heldId = hasItem ? mh.getItem()?.typeId : undefined;

    // ── DESTELLO OSCURO (Black Flash): Puño vacío, 10% probabilidad ──
    if (!hasItem) {
        if (Math.random() <= 0.10) {
            system.run(() => {
                if (!victim.isValid()) return;
                const loc = victim.location, dim = victim.dimension;

                // Daño masivo de tipo mágico
                victim.applyDamage(40, { cause: "magic", damagingEntity: attacker });

                // Partículas de impacto
                dim.spawnParticle("minecraft:sonic_explosion", { x: loc.x, y: loc.y + 1, z: loc.z });
                dim.spawnParticle("minecraft:critical_hit_emitter", { x: loc.x, y: loc.y + 1, z: loc.z });
                dim.spawnParticle("minecraft:large_explosion", loc);

                // Sonidos
                dim.playSound("random.explode", loc, { volume: 0.8, pitch: 0.5 });
                dim.playSound("ambient.weather.thunder", loc, { volume: 1.0, pitch: 1.2 });

                // Notificación
                attacker.onScreenDisplay.setActionBar("§4⚡ §c§l¡BLACK FLASH! §4⚡");
                attacker.sendMessage("§4[Destello Oscuro] §c¡BLACK FLASH! Impacto de energía maldita concentrada.");
            });
        }
        return;
    }

    // ── RESONANCIA (Nobara): Martillo + Muñeco de paja ──
    if (heldId === "jjk:nobara_hammer" && victim.typeId === "jjk:straw_doll") {
        system.run(() => {
            if (!victim.isValid()) return;
            const loc = victim.location, dim = victim.dimension;

            dim.playSound("random.anvil_land", loc, { volume: 1.0, pitch: 0.8 });
            dim.playSound("random.explode", loc, { volume: 0.5, pitch: 1.2 });
            dim.spawnParticle("minecraft:critical_hit_emitter", { x: loc.x, y: loc.y + 1, z: loc.z });
            dim.spawnParticle("minecraft:sonic_explosion", { x: loc.x, y: loc.y + 1, z: loc.z });

            victim.applyDamage(30, { cause: "magic", damagingEntity: attacker });

            attacker.onScreenDisplay.setActionBar("§6🔨 §e§l¡Resonancia activada! §6🔨");
            attacker.sendMessage("§6[Técnica de Estacas] §e¡Resonancia activada! El daño se propaga.");
        });
    }
});
