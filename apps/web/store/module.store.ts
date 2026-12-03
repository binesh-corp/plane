/**
 * Copyright (c) 2023-present Plane Software, Inc. and contributors
 * SPDX-License-Identifier: AGPL-3.0-only
 * See the LICENSE file for details.
 */

import { update, concat, set, sortBy } from "lodash-es";
import { action, computed, observable, makeObservable, runInAction } from "mobx";
import { computedFn } from "mobx-utils";
// types
import type { IModule, ILinkDetails, TModulePlotType, TModuleLevel, TModuleRollup } from "@plane/types";
import { BillingService } from "@plane/services";
import { ALL_MODULE_LEVELS, getProjectModuleLevels } from "@plane/utils";
import type { DistributionUpdates } from "@plane/utils";
import { updateDistribution, orderModules, shouldFilterModule } from "@plane/utils";
// helpers
// services
import { ModuleService } from "@/services/module.service";
import { ModuleArchiveService } from "@/services/module_archive.service";
import { ProjectService } from "@/services/project";
// store
import type { CoreRootStore } from "./root.store";

const SHOW_DESCENDANTS_KEY = "module_show_descendants";

export interface IModuleStore {
  //Loaders
  loader: boolean;
  fetchedMap: Record<string, boolean>;
  hierarchyAccessMap: Record<string, boolean>;
  getModuleLevels: (projectId: string) => TModuleLevel[];
  getVisibleModuleLevels: (projectId: string) => TModuleLevel[];
  getAllProjectModules: (projectId: string) => IModule[];
  isModuleHidden: (moduleId: string) => boolean;
  progressMap: Record<string, TModuleRollup>;
  showDescendants: boolean;
  /** A module with its rolled-up numbers in place of the direct ones, where the plan includes them. */
  getModuleWithProgress: (moduleId: string) => IModule | null;
  hasHierarchyPlan: (workspaceSlug: string) => boolean;
  ensureHierarchyAccess: (workspaceSlug: string) => Promise<boolean>;
  setShowDescendants: (value: boolean) => void;
  fetchHierarchyProgress: (workspaceSlug: string, projectId: string) => Promise<void>;
  plotType: Record<string, TModulePlotType>;
  // observables
  moduleMap: Record<string, IModule>;
  // computed
  projectModuleIds: string[] | null;
  projectArchivedModuleIds: string[] | null;
  // computed actions
  getModulesFetchStatusByProjectId: (projectId: string) => boolean;
  getFilteredModuleIds: (projectId: string) => string[] | null;
  getFilteredArchivedModuleIds: (projectId: string) => string[] | null;
  getModuleById: (moduleId: string) => IModule | null;
  getModuleNameById: (moduleId: string) => string;
  getProjectModuleDetails: (projectId: string) => IModule[] | null;
  getProjectModuleIds: (projectId: string) => string[] | null;
  getPlotTypeByModuleId: (moduleId: string) => TModulePlotType;
  // actions
  setPlotType: (moduleId: string, plotType: TModulePlotType) => void;
  // fetch
  updateModuleDistribution: (distributionUpdates: DistributionUpdates, moduleId: string) => void;
  fetchWorkspaceModules: (workspaceSlug: string) => Promise<IModule[]>;
  fetchModules: (workspaceSlug: string, projectId: string) => Promise<undefined | IModule[]>;
  fetchModulesSlim: (workspaceSlug: string, projectId: string) => Promise<undefined | IModule[]>;
  fetchArchivedModules: (workspaceSlug: string, projectId: string) => Promise<undefined | IModule[]>;
  fetchArchivedModuleDetails: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<IModule>;
  fetchModuleDetails: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<IModule>;
  // crud
  createModule: (workspaceSlug: string, projectId: string, data: Partial<IModule>) => Promise<IModule>;
  updateModuleDetails: (
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    data: Partial<IModule>
  ) => Promise<IModule>;
  deleteModule: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<void>;
  createModuleLink: (
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    data: Partial<ILinkDetails>
  ) => Promise<ILinkDetails>;
  updateModuleLink: (
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    linkId: string,
    data: Partial<ILinkDetails>
  ) => Promise<ILinkDetails>;
  deleteModuleLink: (workspaceSlug: string, projectId: string, moduleId: string, linkId: string) => Promise<void>;
  // favorites
  addModuleToFavorites: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<void>;
  removeModuleFromFavorites: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<void>;
  // archive
  archiveModule: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<void>;
  restoreModule: (workspaceSlug: string, projectId: string, moduleId: string) => Promise<void>;
}

export class ModulesStore implements IModuleStore {
  // observables
  loader: boolean = false;
  moduleMap: Record<string, IModule> = {};
  plotType: Record<string, TModulePlotType> = {};
  //loaders
  fetchedMap: Record<string, boolean> = {};
  /** By workspace slug: whether the plan includes the module hierarchy. Unknown counts as included. */
  hierarchyAccessMap: Record<string, boolean> = {};
  progressMap: Record<string, TModuleRollup> = {};
  /** Whether a module's work item list also holds what its sub-modules and sub-work items bring. */
  showDescendants: boolean =
    typeof window === "undefined" || window.localStorage.getItem(SHOW_DESCENDANTS_KEY) !== "false";
  // root store
  rootStore;
  // services
  projectService;
  moduleService;
  moduleArchiveService;

  constructor(_rootStore: CoreRootStore) {
    makeObservable(this, {
      // observables
      loader: observable.ref,
      moduleMap: observable,
      plotType: observable.ref,
      fetchedMap: observable,
      hierarchyAccessMap: observable,
      progressMap: observable,
      showDescendants: observable.ref,
      setShowDescendants: action,
      fetchHierarchyProgress: action,
      // computed
      projectModuleIds: computed,
      projectArchivedModuleIds: computed,
      // actions
      setPlotType: action,
      fetchWorkspaceModules: action,
      fetchModules: action,
      fetchArchivedModules: action,
      fetchArchivedModuleDetails: action,
      fetchModuleDetails: action,
      createModule: action,
      updateModuleDetails: action,
      deleteModule: action,
      createModuleLink: action,
      updateModuleLink: action,
      deleteModuleLink: action,
      addModuleToFavorites: action,
      removeModuleFromFavorites: action,
      archiveModule: action,
      restoreModule: action,
    });

    this.rootStore = _rootStore;

    // services
    this.projectService = new ProjectService();
    this.moduleService = new ModuleService();
    this.moduleArchiveService = new ModuleArchiveService();
  }

  // computed
  /**
   * get all module ids for the current project
   */
  get projectModuleIds() {
    const projectId = this.rootStore.router.projectId;
    if (!projectId || !this.fetchedMap[projectId]) return null;
    let projectModules = Object.values(this.moduleMap).filter(
      (m) => m.project_id === projectId && !m?.archived_at && !this.isModuleHidden(m.id)
    );
    projectModules = sortBy(projectModules, [(m) => m.sort_order]);
    const projectModuleIds = projectModules.map((m) => m.id);
    return projectModuleIds || null;
  }

  /**
   * get all archived module ids for the current project
   */
  get projectArchivedModuleIds() {
    const projectId = this.rootStore.router.projectId;
    if (!projectId || !this.fetchedMap[projectId]) return null;
    let archivedModules = Object.values(this.moduleMap).filter(
      (m) => m.project_id === projectId && !!m?.archived_at && !this.isModuleHidden(m.id)
    );
    archivedModules = sortBy(archivedModules, [(m) => m.sort_order]);
    const projectModuleIds = archivedModules.map((m) => m.id);
    return projectModuleIds || null;
  }

  /**
   * Returns the fetch status for a specific project
   * @param projectId
   * @returns boolean
   */
  getModulesFetchStatusByProjectId = computedFn((projectId: string) => this.fetchedMap[projectId] ?? false);

  /**
   * @description returns filtered module ids based on display filters and filters
   * @param {TModuleDisplayFilters} displayFilters
   * @param {TModuleFilters} filters
   * @returns {string[] | null}
   */
  getFilteredModuleIds = computedFn((projectId: string) => {
    const displayFilters = this.rootStore.moduleFilter.getDisplayFiltersByProjectId(projectId);
    const filters = this.rootStore.moduleFilter.getFiltersByProjectId(projectId);
    const searchQuery = this.rootStore.moduleFilter.searchQuery;
    if (!this.fetchedMap[projectId]) return null;
    let modules = Object.values(this.moduleMap ?? {}).filter(
      (m) =>
        m.project_id === projectId &&
        !m.archived_at &&
        !this.isModuleHidden(m.id) &&
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        shouldFilterModule(m, displayFilters ?? {}, filters ?? {})
    );
    modules = orderModules(modules, displayFilters?.order_by);
    const moduleIds = modules.map((m) => m.id);
    return moduleIds;
  });

  /**
   * @description returns filtered archived module ids based on display filters and filters
   * @param {string} projectId
   * @returns {string[] | null}
   */
  getFilteredArchivedModuleIds = computedFn((projectId: string) => {
    const displayFilters = this.rootStore.moduleFilter.getDisplayFiltersByProjectId(projectId);
    const filters = this.rootStore.moduleFilter.getArchivedFiltersByProjectId(projectId);
    const searchQuery = this.rootStore.moduleFilter.archivedModulesSearchQuery;
    if (!this.fetchedMap[projectId]) return null;
    let modules = Object.values(this.moduleMap ?? {}).filter(
      (m) =>
        m.project_id === projectId &&
        !!m.archived_at &&
        !this.isModuleHidden(m.id) &&
        m.name.toLowerCase().includes(searchQuery.toLowerCase()) &&
        shouldFilterModule(m, displayFilters ?? {}, filters ?? {})
    );
    modules = orderModules(modules, displayFilters?.order_by);
    const moduleIds = modules.map((m) => m.id);
    return moduleIds;
  });

  /**
   * @description get module by id
   * @param moduleId
   * @returns IModule | null
   */
  getModuleById = computedFn((moduleId: string) => this.moduleMap?.[moduleId] || null);

  /**
   * @description get module by id
   * @param moduleId
   * @returns IModule | null
   */
  getModuleNameById = computedFn((moduleId: string) => this.moduleMap?.[moduleId]?.name);

  /** Every loaded module of the project, hidden and archived ones included, in manual order. */
  getAllProjectModules = computedFn((projectId: string) =>
    sortBy(
      Object.values(this.moduleMap).filter((m) => m.project_id === projectId),
      [(m) => m.sort_order]
    )
  );

  private hasHierarchyAccess = () => this.hierarchyAccessMap[this.rootStore.router.workspaceSlug ?? ""] !== false;

  /** Levels a module of the project may be written at: only the flat default without the plan. */
  getModuleLevels = computedFn((projectId: string): TModuleLevel[] =>
    this.hasHierarchyAccess()
      ? getProjectModuleLevels(this.rootStore.projectRoot.project.getProjectById(projectId))
      : ["feature"]
  );

  /** Levels shown in the project. Without the plan, or before the project loads, nothing is hidden. */
  getVisibleModuleLevels = computedFn((projectId: string): TModuleLevel[] => {
    const project = this.rootStore.projectRoot.project.getProjectById(projectId);
    return project && this.hasHierarchyAccess() ? getProjectModuleLevels(project) : ALL_MODULE_LEVELS;
  });

  isModuleHidden = computedFn((moduleId: string) => {
    const module = this.moduleMap[moduleId];
    return !!module?.level && !this.getVisibleModuleLevels(module.project_id).includes(module.level);
  });

  private fetchHierarchyAccess = async (workspaceSlug: string) => {
    try {
      const { results } = await BillingService.workspaceFeatureFlags(workspaceSlug);
      const flag = results.find((row) => row.code === "module_hierarchy");
      runInAction(() => {
        set(this.hierarchyAccessMap, [workspaceSlug], !flag || (flag.has_access && flag.is_enabled));
      });
    } catch (error) {
      console.error("Failed to fetch the module hierarchy access", error);
    }
  };

  getModuleWithProgress = computedFn((moduleId: string) => {
    const module = this.getModuleById(moduleId);
    const rollup = this.progressMap[moduleId];
    return module && rollup ? { ...module, ...rollup } : module;
  });

  hasHierarchyPlan = (workspaceSlug: string) => this.hierarchyAccessMap[workspaceSlug] === true;

  ensureHierarchyAccess = async (workspaceSlug: string) => {
    if (this.hierarchyAccessMap[workspaceSlug] === undefined) await this.fetchHierarchyAccess(workspaceSlug);
    return this.hasHierarchyPlan(workspaceSlug);
  };

  setShowDescendants = (value: boolean) => {
    this.showDescendants = value;
    window.localStorage.setItem(SHOW_DESCENDANTS_KEY, String(value));
  };

  fetchHierarchyProgress = async (workspaceSlug: string, projectId: string) => {
    if (!(await this.ensureHierarchyAccess(workspaceSlug))) return;
    try {
      const progress = await this.moduleService.getHierarchyProgress(workspaceSlug, projectId);
      runInAction(() => {
        Object.entries(progress).forEach(([moduleId, rollup]) => set(this.progressMap, [moduleId], rollup));
      });
    } catch (error) {
      console.error("Failed to fetch the module hierarchy progress", error);
    }
  };

  /**
   * @description returns list of module details of the project id passed as argument
   * @param projectId
   */
  getProjectModuleDetails = computedFn((projectId: string) => {
    if (!this.fetchedMap[projectId]) return null;
    const projectModules = this.getAllProjectModules(projectId).filter(
      (m) => !m.archived_at && !this.isModuleHidden(m.id)
    );
    return projectModules;
  });

  /**
   * @description returns list of module ids of the project id passed as argument
   * @param projectId
   */
  getProjectModuleIds = computedFn((projectId: string) => {
    const projectModules = this.getProjectModuleDetails(projectId);
    if (!projectModules) return null;
    const projectModuleIds = projectModules.map((m) => m.id);
    return projectModuleIds;
  });

  /**
   * @description gets the plot type for the module store
   * @param {TModulePlotType} plotType
   */
  getPlotTypeByModuleId = (moduleId: string) => {
    const { projectId } = this.rootStore.router;

    return projectId && this.rootStore.projectEstimate.areEstimateEnabledByProjectId(projectId)
      ? this.plotType[moduleId] || "burndown"
      : "burndown";
  };

  /**
   * @description updates the plot type for the module store
   * @param {TModulePlotType} plotType
   */
  setPlotType = (moduleId: string, plotType: TModulePlotType) => {
    set(this.plotType, [moduleId], plotType);
  };

  /**
   * @description fetch all modules
   * @param workspaceSlug
   * @returns IModule[]
   */
  fetchWorkspaceModules = async (workspaceSlug: string) => {
    void this.fetchHierarchyAccess(workspaceSlug);
    return await this.moduleService.getWorkspaceModules(workspaceSlug).then((response) => {
      runInAction(() => {
        response.forEach((module) => {
          set(this.moduleMap, [module.id], { ...this.moduleMap[module.id], ...module });
        });
        // check for all unique project ids and update the fetchedMap
        const uniqueProjectIds = new Set(response.map((module) => module.project_id));
        uniqueProjectIds.forEach((projectId) => {
          set(this.fetchedMap, projectId, true);
        });
      });
      return response;
    });
  };

  /**
   * @description fetch all modules
   * @param workspaceSlug
   * @param projectId
   * @returns IModule[]
   */
  fetchModules = async (workspaceSlug: string, projectId: string) => {
    try {
      this.loader = true;
      void this.fetchHierarchyAccess(workspaceSlug).then(() => this.fetchHierarchyProgress(workspaceSlug, projectId));
      await this.moduleService.getModules(workspaceSlug, projectId).then((response) => {
        runInAction(() => {
          response.forEach((module) => {
            set(this.moduleMap, [module.id], { ...this.moduleMap[module.id], ...module });
          });
          set(this.fetchedMap, projectId, true);
          this.loader = false;
        });
        return response;
      });
    } catch {
      this.loader = false;
      return undefined;
    }
  };

  /**
   * @description fetch all modules
   * @param workspaceSlug
   * @param projectId
   * @returns IModule[]
   */
  fetchModulesSlim = async (workspaceSlug: string, projectId: string) => {
    try {
      this.loader = true;
      await this.moduleService.getWorkspaceModules(workspaceSlug).then((response) => {
        const projectModules = response.filter((module) => module.project_id === projectId);
        runInAction(() => {
          projectModules.forEach((module) => {
            set(this.moduleMap, [module.id], { ...this.moduleMap[module.id], ...module });
          });
          set(this.fetchedMap, projectId, true);
          this.loader = false;
        });
        return projectModules;
      });
    } catch {
      this.loader = false;
      return undefined;
    }
  };

  /**
   * @description fetch all archived modules
   * @param workspaceSlug
   * @param projectId
   * @returns IModule[]
   */
  fetchArchivedModules = async (workspaceSlug: string, projectId: string) => {
    this.loader = true;
    return await this.moduleArchiveService
      .getArchivedModules(workspaceSlug, projectId)
      .then((response) => {
        runInAction(() => {
          response.forEach((module) => {
            set(this.moduleMap, [module.id], { ...this.moduleMap[module.id], ...module });
          });
          this.loader = false;
        });
        return response;
      })
      .catch(() => {
        this.loader = false;
        return undefined;
      });
  };

  /**
   * @description fetch module details
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @returns IModule
   */
  fetchArchivedModuleDetails = async (workspaceSlug: string, projectId: string, moduleId: string) =>
    await this.moduleArchiveService.getArchivedModuleDetails(workspaceSlug, projectId, moduleId).then((response) => {
      runInAction(() => {
        set(this.moduleMap, [response.id], { ...this.moduleMap?.[response.id], ...response });
      });
      return response;
    });

  /**
   * This method updates the module's stats locally without fetching the updated stats from backend
   * @param distributionUpdates
   * @param moduleId
   * @returns
   */
  updateModuleDistribution = (distributionUpdates: DistributionUpdates, moduleId: string) => {
    const moduleInfo = this.moduleMap[moduleId];

    if (!moduleInfo) return;

    runInAction(() => {
      updateDistribution(moduleInfo, distributionUpdates);
    });
  };

  /**
   * @description fetch module details
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @returns IModule
   */
  fetchModuleDetails = async (workspaceSlug: string, projectId: string, moduleId: string) => {
    const includeDescendants = await this.ensureHierarchyAccess(workspaceSlug);
    const { rollup, ...module } = await this.moduleService.getModuleDetails(
      workspaceSlug,
      projectId,
      moduleId,
      includeDescendants
    );
    runInAction(() => {
      set(this.moduleMap, [moduleId], module);
      if (rollup) set(this.progressMap, [moduleId], rollup);
    });
    // a change here moves the numbers of every module above it
    if (includeDescendants) void this.fetchHierarchyProgress(workspaceSlug, projectId);
    return module;
  };

  /**
   * @description creates a new module
   * @param workspaceSlug
   * @param projectId
   * @param data
   * @returns IModule
   */
  createModule = async (workspaceSlug: string, projectId: string, data: Partial<IModule>) =>
    await this.moduleService.createModule(workspaceSlug, projectId, data).then((response) => {
      runInAction(() => {
        set(this.moduleMap, [response?.id], response);
      });
      return response;
    });

  /**
   * @description updates module details
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @param data
   * @returns IModule
   */
  updateModuleDetails = async (workspaceSlug: string, projectId: string, moduleId: string, data: Partial<IModule>) => {
    const originalModuleDetails = this.getModuleById(moduleId);
    try {
      runInAction(() => {
        set(this.moduleMap, [moduleId], { ...originalModuleDetails, ...data });
      });
      const response = await this.moduleService.patchModule(workspaceSlug, projectId, moduleId, data);
      if ("parent_id" in data) void this.fetchHierarchyProgress(workspaceSlug, projectId);
      return response;
    } catch (error) {
      console.error("Failed to update module in module store", error);
      runInAction(() => {
        set(this.moduleMap, [moduleId], { ...originalModuleDetails });
      });
      throw error;
    }
  };

  /**
   * @description deletes a module
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   */
  deleteModule = async (workspaceSlug: string, projectId: string, moduleId: string) => {
    const moduleDetails = this.getModuleById(moduleId);
    if (!moduleDetails) return;
    await this.moduleService.deleteModule(workspaceSlug, projectId, moduleId).then(() => {
      runInAction(() => {
        Object.values(this.moduleMap)
          .filter((m) => m.parent_id === moduleId)
          .forEach((child) => set(this.moduleMap, [child.id, "parent_id"], moduleDetails.parent_id));
        delete this.moduleMap[moduleId];
        if (this.rootStore.favorite.entityMap[moduleId]) this.rootStore.favorite.removeFavoriteFromStore(moduleId);
      });
      return null;
    });
  };

  /**
   * @description creates a new module link
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @param data
   * @returns ILinkDetails
   */
  createModuleLink = async (
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    data: Partial<ILinkDetails>
  ) => {
    const moduleLink = await this.moduleService.createModuleLink(workspaceSlug, projectId, moduleId, data);
    runInAction(() => {
      update(this.moduleMap, [moduleId, "link_module"], (moduleLinks = []) => concat(moduleLinks, moduleLink));
    });
    return moduleLink;
  };

  /**
   * @description updates module link details
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @param linkId
   * @param data
   * @returns ILinkDetails
   */
  updateModuleLink = async (
    workspaceSlug: string,
    projectId: string,
    moduleId: string,
    linkId: string,
    data: Partial<ILinkDetails>
  ) => {
    const originalModuleDetails = this.getModuleById(moduleId);
    try {
      const linkModules = originalModuleDetails?.link_module?.map((link) =>
        link.id === linkId ? { ...link, ...data } : link
      );
      runInAction(() => {
        set(this.moduleMap, [moduleId, "link_module"], linkModules);
      });
      const response = await this.moduleService.updateModuleLink(workspaceSlug, projectId, moduleId, linkId, data);
      return response;
    } catch (error) {
      console.error("Failed to update module link in module store", error);
      runInAction(() => {
        set(this.moduleMap, [moduleId, "link_module"], originalModuleDetails?.link_module);
      });
      throw error;
    }
  };

  /**
   * @description deletes a module link
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @param linkId
   */
  deleteModuleLink = async (workspaceSlug: string, projectId: string, moduleId: string, linkId: string) => {
    const moduleLink = await this.moduleService.deleteModuleLink(workspaceSlug, projectId, moduleId, linkId);
    runInAction(() => {
      update(this.moduleMap, [moduleId, "link_module"], (moduleLinks = []) =>
        moduleLinks.filter((link: ILinkDetails) => link.id !== linkId)
      );
    });
    return moduleLink;
  };

  /**
   * @description adds a module to favorites
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @returns
   */
  addModuleToFavorites = async (workspaceSlug: string, projectId: string, moduleId: string) => {
    try {
      const moduleDetails = this.getModuleById(moduleId);
      if (moduleDetails?.is_favorite) return;
      runInAction(() => {
        set(this.moduleMap, [moduleId, "is_favorite"], true);
      });
      await this.rootStore.favorite.addFavorite(workspaceSlug.toString(), {
        entity_type: "module",
        entity_identifier: moduleId,
        project_id: projectId,
        entity_data: { name: this.moduleMap[moduleId].name || "" },
      });
    } catch (error) {
      console.error("Failed to add module to favorites in module store", error);
      runInAction(() => {
        set(this.moduleMap, [moduleId, "is_favorite"], false);
      });
    }
  };

  /**
   * @description removes a module from favorites
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @returns
   */
  removeModuleFromFavorites = async (workspaceSlug: string, projectId: string, moduleId: string) => {
    try {
      const moduleDetails = this.getModuleById(moduleId);
      if (!moduleDetails?.is_favorite) return;
      runInAction(() => {
        set(this.moduleMap, [moduleId, "is_favorite"], false);
      });
      await this.rootStore.favorite.removeFavoriteEntity(workspaceSlug, moduleId);
    } catch (error) {
      console.error("Failed to remove module from favorites in module store", error);
      runInAction(() => {
        set(this.moduleMap, [moduleId, "is_favorite"], true);
      });
    }
  };

  /**
   * @description archives a module
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @returns
   */
  archiveModule = async (workspaceSlug: string, projectId: string, moduleId: string) => {
    const moduleDetails = this.getModuleById(moduleId);
    if (moduleDetails?.archived_at) return;
    await this.moduleArchiveService
      .archiveModule(workspaceSlug, projectId, moduleId)
      .then((response) => {
        runInAction(() => {
          set(this.moduleMap, [moduleId, "archived_at"], response.archived_at);
          if (this.rootStore.favorite.entityMap[moduleId]) this.rootStore.favorite.removeFavoriteFromStore(moduleId);
        });
        return null;
      })
      .catch((error) => {
        console.error("Failed to archive module in module store", error);
      });
  };

  /**
   * @description restores a module
   * @param workspaceSlug
   * @param projectId
   * @param moduleId
   * @returns
   */
  restoreModule = async (workspaceSlug: string, projectId: string, moduleId: string) => {
    const moduleDetails = this.getModuleById(moduleId);
    if (!moduleDetails?.archived_at) return;
    await this.moduleArchiveService
      .restoreModule(workspaceSlug, projectId, moduleId)
      .then(() => {
        runInAction(() => {
          set(this.moduleMap, [moduleId, "archived_at"], null);
        });
        return null;
      })
      .catch((error) => {
        console.error("Failed to restore module in module store", error);
      });
  };
}
