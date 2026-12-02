package com.flowerchain;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;

class FlowerChainModulithTest {

    private static final Map<String, Integer> MODULE_LAYERS = Map.ofEntries(
            Map.entry("shared", 0),
            Map.entry("audit", 1),
            Map.entry("branch", 2),
            Map.entry("customer", 2),
            Map.entry("identity", 3),
            Map.entry("catalog", 3),
            Map.entry("inventory", 4),
            Map.entry("order", 5),
            Map.entry("delivery", 6),
            Map.entry("payment", 6),
            Map.entry("notification", 7),
            Map.entry("reporting", 7));

    @Test
    void test020_verifyAcyclicTopologicalModuleDependenciesAndAll12ModulesPresent() {
        ApplicationModules modules = ApplicationModules.of(FlowerChainApplication.class);

        Set<String> moduleNames = modules.stream()
                .map(m -> m.getIdentifier().toString())
                .collect(java.util.stream.Collectors.toSet());
        assertThat(moduleNames).containsExactlyInAnyOrderElementsOf(MODULE_LAYERS.keySet());

        // Verify strictly acyclic topological order (L7 -> L6 -> L5 -> L4 -> L3 -> L2 -> L1 -> L0)
        // and ensure no module calls another module's internal package
        modules.forEach(module -> {
            String sourceName = module.getIdentifier().toString();
            int sourceLayer = MODULE_LAYERS.get(sourceName);
            module.getDirectDependencies(modules).stream().forEach(dep -> {
                String targetName = dep.getTargetModule().getIdentifier().toString();
                int targetLayer = MODULE_LAYERS.get(targetName);
                assertThat(targetLayer)
                        .as("Module '%s' (L%d) must only depend on lower-layer modules, found dependency on '%s' (L%d)",
                                sourceName, sourceLayer, targetName, targetLayer)
                        .isLessThan(sourceLayer);
                String targetPkg = dep.getTargetType().getPackageName();
                assertThat(targetPkg)
                        .as("Module '%s' must not depend on another module's internal package (%s)",
                                sourceName, targetPkg)
                        .doesNotContain(".internal");
            });
        });
    }
}
