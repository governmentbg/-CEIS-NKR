import { bgFormKeywords } from "./bg-form-keywords.generated";
import { publicationFormKeywords } from "./publication-form-keywords.generated";

export const str = {
    common: {
        migratedRecord: {
            optionalFieldHint: "str_common_migrated_record_optional_field_hint",
            noData: "str_common_migrated_record_no_data",
            amountWithBgn: "str_common_migrated_record_amount_with_bgn",
            bgnAmountHint: "str_common_migrated_record_bgn_amount_hint",
            errors: {
                notAwaitingEnrichment:
                    "str_common_migrated_record_errors_not_awaiting_enrichment",
                awaitingEnrichment:
                    "str_common_migrated_record_errors_awaiting_enrichment",
                enrichmentRequiresWorkingCopy:
                    "str_common_migrated_record_errors_enrichment_requires_working_copy",
                workingCopyNotAvailable:
                    "str_common_migrated_record_errors_working_copy_not_available",
                workingCopyNotDiscardable:
                    "str_common_migrated_record_errors_working_copy_not_discardable",
            },
            enrichment: {
                save: "str_common_migrated_record_enrichment_save",
                saving: "str_common_migrated_record_enrichment_saving",
                saveFailed: "str_common_migrated_record_enrichment_save_failed",
                banner: "str_common_migrated_record_enrichment_banner",
                awaitingBadge:
                    "str_common_migrated_record_enrichment_awaiting_badge",
                goToBasicData:
                    "str_common_migrated_record_enrichment_go_to_basic_data",
                listBanner: "str_common_migrated_record_enrichment_list_banner",
                showAwaiting:
                    "str_common_migrated_record_enrichment_show_awaiting",
                showAll: "str_common_migrated_record_enrichment_show_all",
                actionLocked:
                    "str_common_migrated_record_enrichment_action_locked",
                confirmTitle:
                    "str_common_migrated_record_enrichment_confirm_title",
                confirmProcedureDescription:
                    "str_common_migrated_record_enrichment_confirm_procedure_description",
                confirmConcessionDescription:
                    "str_common_migrated_record_enrichment_confirm_concession_description",
                workingCopyBanner:
                    "str_common_migrated_record_enrichment_working_copy_banner",
                workingCopyOriginalBanner:
                    "str_common_migrated_record_enrichment_working_copy_original_banner",
                workingCopyNotCreated:
                    "str_common_migrated_record_enrichment_working_copy_not_created",
                goToWorkingCopy:
                    "str_common_migrated_record_enrichment_go_to_working_copy",
                workingCopyActionLocked:
                    "str_common_migrated_record_enrichment_working_copy_action_locked",
                finalise: "str_common_migrated_record_enrichment_finalise",
                finalising: "str_common_migrated_record_enrichment_finalising",
                workingCopyMergeNoticeDescription:
                    "str_common_migrated_record_enrichment_working_copy_merge_notice_description",
            },
            legacySubjectTypes: {
                useZk2018:
                    "str_common_migrated_record_legacy_subject_types_use_zk_2018",
                constructionZk2006:
                    "str_common_migrated_record_legacy_subject_types_construction_zk_2006",
                servicesZk2006:
                    "str_common_migrated_record_legacy_subject_types_services_zk_2006",
                specialUseStatePropertyZk1995:
                    "str_common_migrated_record_legacy_subject_types_special_use_state_property_zk_1995",
                specialUseMunicipalPropertyZos:
                    "str_common_migrated_record_legacy_subject_types_special_use_municipal_property_zos",
            },
        },
    },
    core: {
        productName: "str_core_product_name",
        workspaceTitle: "str_core_workspace_title",
        login: "str_core_login",
        start: "str_core_start",
        back: "str_core_back",
        error: "str_core_error",
        tableSearch: {
            placeholder: "str_core_table_search_placeholder",
        },
        publicRegisterSearch: {
            tabsLabel: "str_core_public_register_search_tabs_label",
            proceduresTab: "str_core_public_register_search_procedures_tab",
            concessionsTab: "str_core_public_register_search_concessions_tab",
        },
        landing: {
            introPurpose: "str_core_landing_intro_purpose",
            introCapabilities: "str_core_landing_intro_capabilities",
            readMore: "str_core_landing_read_more",
        },
        nav: {
            procedures: "str_core_nav_procedures",
            concessions: "str_core_nav_concessions",
            information: "str_core_nav_information",
            map: "str_core_nav_map",
            news: "str_core_nav_news",
            about: "str_core_nav_about",
            openMenu: "str_core_nav_open_menu",
            menuTitle: "str_core_nav_menu_title",
            menuDescription: "str_core_nav_menu_description",
        },
        map: {
            searchPlaceholder: "str_core_map_search_placeholder",
            missingApiKeyMessage: "str_core_map_missing_api_key",
            viewToggleLabel: "str_core_map_view_toggle_label",
            canvasLabel: "str_core_map_canvas_label",
            canvasDescription: "str_core_map_canvas_description",
            filters: {
                statusLabel: "str_core_map_filters_status_label",
                statusNoResults: "str_core_map_filters_status_no_results",
                textPlaceholder: "str_core_map_filters_text_placeholder",
                thresholdLabel: "str_core_map_filters_threshold_label",
                thresholdAll: "str_core_map_filters_threshold_all",
                clear: "str_core_map_filters_clear",
            },
        },
        workspaces: {
            commonTitle: "str_core_workspace_common_title",
            adminTitle: "str_core_workspace_admin_title",
            concedentTitle: "str_core_workspace_concedent_title",
            adminConcedentsTitle: "str_core_workspace_admin_concedents_title",
            adminConcedentsEmptyState:
                "str_core_workspace_admin_concedents_empty_state",
            navigation: {
                label: "str_core_workspace_navigation_label",
                overview: "str_core_workspace_navigation_overview",
                concedents: "str_core_workspace_navigation_concedents",
                concedentProfile:
                    "str_core_workspace_navigation_concedent_profile",
                employees: "str_core_workspace_navigation_employees",
                invitations: "str_core_workspace_navigation_invitations",
                users: "str_core_workspace_navigation_users",
                applicationLog: "str_core_workspace_navigation_application_log",
                procedures: "str_core_workspace_navigation_procedures",
                concessions: "str_core_workspace_navigation_concessions",
                filesAndFolders:
                    "str_core_workspace_navigation_files_and_folders",
                publicContent: "str_core_workspace_navigation_public_content",
                news: "str_core_workspace_navigation_news",
                systemPages: "str_core_workspace_navigation_system_pages",
                preliminaryControl:
                    "str_core_workspace_navigation_preliminary_control",
            },
            organizationSwitcher: {
                currentOrganization:
                    "str_core_workspace_organization_switcher_current_organization",
                label: "str_core_workspace_organization_switcher_label",
                switchFailed:
                    "str_core_workspace_organization_switcher_switch_failed",
            },
            organizationTypes: {
                concedent: "str_core_workspace_organization_type_concedent",
                systemAdmin:
                    "str_core_workspace_organization_type_system_admin",
            },
            pager: {
                label: "str_core_workspace_pager_label",
                next: "str_core_workspace_pager_next",
                previous: "str_core_workspace_pager_previous",
                currentPage: "str_core_workspace_pager_current_page",
                morePages: "str_core_workspace_pager_more_pages",
            },
        },
        signedInAs: "str_core_signed_in_as",
        notifications: {
            regionLabel: "str_core_notifications_region_label",
        },
        dialog: {
            cancel: "str_core_dialog_cancel",
            confirm: "str_core_dialog_confirm",
            close: "str_core_dialog_close",
            unsavedChangesTitle: "str_core_dialog_unsaved_changes_title",
            unsavedChangesBody: "str_core_dialog_unsaved_changes_body",
            discard: "str_core_dialog_discard",
            keepEditing: "str_core_dialog_keep_editing",
        },
        nameHistory: {
            viewHistory: "str_core_name_history_view_history",
            current: "str_core_name_history_current",
            since: "str_core_name_history_since",
        },
        field: {
            required: "str_core_field_required",
            clearValue: "str_core_field_clear_value",
            characterCount: "str_core_field_character_count",
        },
        combobox: {
            clearSelection: "str_core_combobox_clear_selection",
            openOptions: "str_core_combobox_open_options",
        },
        datePicker: {
            placeholder: "str_core_date_picker_placeholder",
            selectDate: "str_core_date_picker_select_date",
        },
        dateTimePicker: {
            timeLabel: "str_core_date_time_picker_time_label",
        },
        timePicker: {
            placeholder: "str_core_time_picker_placeholder",
        },
        codePicker: {
            searchPlaceholder: "str_core_code_picker_search_placeholder",
            expand: "str_core_code_picker_expand",
            collapse: "str_core_code_picker_collapse",
            select: "str_core_code_picker_select",
            selectedCount: "str_core_code_picker_selected_count",
            removeCode: "str_core_code_picker_remove_code",
        },
        cpvPicker: {
            placeholder: "str_core_cpv_picker_placeholder",
            placeholderMultiple: "str_core_cpv_picker_placeholder_multiple",
            title: "str_core_cpv_picker_title",
            titleMultiple: "str_core_cpv_picker_title_multiple",
            noResults: "str_core_cpv_picker_no_results",
        },
        nutsPicker: {
            placeholder: "str_core_nuts_picker_placeholder",
            placeholderMultiple: "str_core_nuts_picker_placeholder_multiple",
            title: "str_core_nuts_picker_title",
            titleMultiple: "str_core_nuts_picker_title_multiple",
            noResults: "str_core_nuts_picker_no_results",
        },
        fileDrop: {
            prompt: "str_core_file_drop_prompt",
            promptMultiple: "str_core_file_drop_prompt_multiple",
            hint: "str_core_file_drop_hint",
            hintWithArchives: "str_core_file_drop_hint_with_archives",
            uploading: "str_core_file_drop_uploading",
            uploaded: "str_core_file_drop_uploaded",
            filesUploaded: "str_core_file_drop_files_uploaded",
            remove: "str_core_file_drop_remove",
            invalidFile: "str_core_file_drop_invalid_file",
            uploadFailed: "str_core_file_drop_upload_failed",
        },
        validation: {
            invalidEmail: "str_core_validation_invalid_email",
            invalidNumber: "str_core_validation_invalid_number",
            invalidPhone: "str_core_validation_invalid_phone",
            invalidSha256Hash: "str_core_validation_invalid_sha256_hash",
            invalidEgn: "str_core_validation_invalid_egn",
            invalidEik: "str_core_validation_invalid_eik",
            invalid: "str_core_validation_invalid",
            invalidValue: "str_core_validation_invalid_value",
            invalidUuid: "str_core_validation_invalid_uuid",
            invalidUrl: "str_core_validation_invalid_url",
            duplicate: "str_core_validation_duplicate",
            maxCount: "str_core_validation_max_count",
            maxLength: "str_core_validation_max_length",
            maxNumber: "str_core_validation_max_number",
            minLength: "str_core_validation_min_length",
            minNumber: "str_core_validation_min_number",
            required: "str_core_validation_required",
            invalidRole: "str_core_validation_invalid_role",
            roleRequired: "str_core_validation_role_required",
        },
        languageSwitcher: {
            changeFailed: "str_core_language_switcher_change_failed",
            label: "str_core_language_switcher_label",
        },
        languages: {
            bg: "str_core_language_bg",
            bgShort: "str_core_language_bg_short",
            en: "str_core_language_en",
            enShort: "str_core_language_en_short",
        },
        userMenu: {
            label: "str_core_user_menu_label",
            profile: "str_core_user_menu_profile",
        },
        userProfile: {
            back: "str_core_user_profile_back",
            culture: "str_core_user_profile_culture",
            email: "str_core_user_profile_email",
            emailPlaceholder: "str_core_user_profile_email_placeholder",
            firstName: "str_core_user_profile_first_name",
            image: "str_core_user_profile_image",
            imageChoose: "str_core_user_profile_image_choose",
            imageUploaded: "str_core_user_profile_image_uploaded",
            imageUploading: "str_core_user_profile_image_uploading",
            invalidImage: "str_core_user_profile_invalid_image",
            lastName: "str_core_user_profile_last_name",
            middleName: "str_core_user_profile_middle_name",
            phone: "str_core_user_profile_phone",
            phonePlaceholder: "str_core_user_profile_phone_placeholder",
            save: "str_core_user_profile_save",
            saved: "str_core_user_profile_saved",
            saving: "str_core_user_profile_saving",
            title: "str_core_user_profile_title",
            updateFailed: "str_core_user_profile_update_failed",
            updateImageFailed: "str_core_user_profile_update_image_failed",
            workPosition: "str_core_user_profile_work_position",
        },
        invitations: {
            accept: "str_core_invitations_accept",
            alreadyUnavailable: "str_core_invitations_already_unavailable",
            continue: "str_core_invitations_continue",
            emailLabel: "str_core_invitations_email_label",
            errorTitle: "str_core_invitations_error_title",
            intro: "str_core_invitations_intro",
            organizationLabel: "str_core_invitations_organization_label",
            publicTitle: "str_core_invitations_public_title",
            successBody: "str_core_invitations_success_body",
            successTitle: "str_core_invitations_success_title",
            unavailableBody: "str_core_invitations_unavailable_body",
            unavailableTitle: "str_core_invitations_unavailable_title",
            errors: {
                activeOrganizationSelectionFailed:
                    "str_core_invitations_error_active_organization_selection_failed",
                authenticationRequired:
                    "str_core_invitations_error_authentication_required",
                invalidInvitation:
                    "str_core_invitations_error_invalid_invitation",
                invitationUnavailable:
                    "str_core_invitations_error_invitation_unavailable",
                invitationNotCancellable:
                    "str_core_invitations_error_invitation_not_cancellable",
                alreadyInOrganization:
                    "str_core_invitations_error_already_in_organization",
                alreadyMemberOfOrganization:
                    "str_core_invitations_error_already_member_of_organization",
                membershipLimitReached:
                    "str_core_invitations_error_membership_limit_reached",
                organizationUnavailable:
                    "str_core_invitations_error_organization_unavailable",
            },
        },
        employees: {
            errors: {
                notFound: "str_core_employees_error_not_found",
                cannotUpdateOwnStatus:
                    "str_core_employees_error_cannot_update_own_status",
            },
        },
        emails: {
            organizationInvitation: {
                body: "str_core_emails_organization_invitation_body",
                footer: "str_core_emails_organization_invitation_footer",
                invitationLink:
                    "str_core_emails_organization_invitation_invitation_link",
                subject: "str_core_emails_organization_invitation_subject",
                title: "str_core_emails_organization_invitation_title",
                viewInvitation:
                    "str_core_emails_organization_invitation_view_invitation",
            },
        },
        documents: {
            downloadFailed: "str_core_documents_download_failed",
            invalid: "str_core_documents_invalid",
        },
        organizationProfile: {
            changesNotSaved: "str_core_organization_profile_changes_not_saved",
            employeesEmpty: "str_core_organization_profile_employees_empty",
            employeesTitle: "str_core_organization_profile_employees_title",
            invitationsEmpty: "str_core_organization_profile_invitations_empty",
            invitationsTitle: "str_core_organization_profile_invitations_title",
            activateEmployee: "str_core_organization_profile_activate_employee",
            blockEmployee: "str_core_organization_profile_block_employee",
            cancelInvitation: "str_core_organization_profile_cancel_invitation",
            invitationCancelled:
                "str_core_organization_profile_invitation_cancelled",
            invitationCancelFailed:
                "str_core_organization_profile_invitation_cancel_failed",
            invitationCreated:
                "str_core_organization_profile_invitation_created",
            employeeStatus: {
                active: "str_core_organization_profile_employee_status_active",
                blocked:
                    "str_core_organization_profile_employee_status_blocked",
            },
            employeeStatusUpdated:
                "str_core_organization_profile_employee_status_updated",
            employeeStatusUpdateFailed:
                "str_core_organization_profile_employee_status_update_failed",
            statusDialog: {
                title: "str_core_organization_profile_status_dialog_title",
                confirmBlock:
                    "str_core_organization_profile_status_dialog_confirm_block",
                confirmActivate:
                    "str_core_organization_profile_status_dialog_confirm_activate",
            },
            cancelInvitationDialog: {
                title: "str_core_organization_profile_cancel_invitation_dialog_title",
                confirmText:
                    "str_core_organization_profile_cancel_invitation_dialog_confirm_text",
            },
            invitationStatus: {
                pending:
                    "str_core_organization_profile_invitation_status_pending",
            },
            invite: "str_core_organization_profile_invite",
            logo: "str_core_organization_profile_logo",
            notFound: "str_core_organization_profile_not_found",
            title: "str_core_organization_profile_title",
            updateFailed: "str_core_organization_profile_update_failed",
            table: {
                actions: "str_core_organization_profile_table_actions",
                createdAt: "str_core_organization_profile_table_created_at",
                email: "str_core_organization_profile_table_email",
                expiresAt: "str_core_organization_profile_table_expires_at",
                name: "str_core_organization_profile_table_name",
                role: "str_core_organization_profile_table_role",
                status: "str_core_organization_profile_table_status",
            },
            inviteDialog: {
                title: "str_core_organization_profile_invite_dialog_title",
                email: "str_core_organization_profile_invite_dialog_email",
                emailPlaceholder:
                    "str_core_organization_profile_invite_dialog_email_placeholder",
                roles: "str_core_organization_profile_invite_dialog_roles",
                submit: "str_core_organization_profile_invite_dialog_submit",
                submitting:
                    "str_core_organization_profile_invite_dialog_submitting",
                close: "str_core_organization_profile_invite_dialog_close",
                emailAlreadyInOrganization:
                    "str_core_organization_profile_invite_dialog_email_already_in_organization",
                emailAlreadyInvited:
                    "str_core_organization_invitation_email_already_invited",
            },
            viewRoles: "str_core_organization_profile_view_roles",
            manageRoles: "str_core_organization_profile_manage_roles",
            rolesDialog: {
                title: "str_core_organization_profile_roles_dialog_title",
                roles: "str_core_organization_profile_roles_dialog_roles",
                save: "str_core_organization_profile_roles_dialog_save",
                saving: "str_core_organization_profile_roles_dialog_saving",
                close: "str_core_organization_profile_roles_dialog_close",
                saved: "str_core_organization_profile_roles_dialog_saved",
            },
        },
        roles: {
            systemGlobalAdministrator: "str_role_system_global_administrator",
            systemModerator: "str_role_system_moderator",
            organizationAdministrator: "str_role_organization_administrator",
            organizationOfficer: "str_role_organization_officer",
        },
        concedents: {
            errors: {
                notFound: "str_core_concedents_error_not_found",
                organizationNotFound:
                    "str_core_concedents_error_organization_not_found",
                organizationNotConcedent:
                    "str_core_concedents_error_organization_not_concedent",
            },
            profileGate: {
                title: "str_core_concedents_profile_gate_title",
                description: "str_core_concedents_profile_gate_description",
                goToProfile: "str_core_concedents_profile_gate_go_to_profile",
                contactAdministrator:
                    "str_core_concedents_profile_gate_contact_administrator",
            },
            create: {
                close: "str_core_concedents_create_close",
                concedentName: "str_core_concedents_create_concedent_name",
                concedentNamePlaceholder:
                    "str_core_concedents_create_concedent_name_placeholder",
                concedentType: "str_core_concedents_create_concedent_type",
                created: "str_core_concedents_create_created",
                invitationEmail: "str_core_concedents_create_invitation_email",
                invitationEmailPlaceholder:
                    "str_core_concedents_create_invitation_email_placeholder",
                emailAlreadyInOrganization:
                    "str_core_concedents_create_email_already_in_organization",
                organizationName:
                    "str_core_concedents_create_organization_name",
                organizationNamePlaceholder:
                    "str_core_concedents_create_organization_name_placeholder",
                open: "str_core_concedents_create_open",
                selectConcedentType:
                    "str_core_concedents_create_select_concedent_type",
                submit: "str_core_concedents_create_submit",
                submitting: "str_core_concedents_create_submitting",
                title: "str_core_concedents_create_title",
            },
            types: {
                municipal: "str_core_concedents_type_municipal",
                state: "str_core_concedents_type_state",
            },
            statuses: {
                active: "str_core_concedents_status_active",
                blocked: "str_core_concedents_status_blocked",
            },
            tabs: {
                label: "str_core_concedents_tabs_label",
                profile: "str_core_concedents_tabs_profile",
                employees: "str_core_concedents_tabs_employees",
                invitations: "str_core_concedents_tabs_invitations",
            },
            table: {
                name: "str_core_concedents_table_name",
                orgName: "str_core_concedents_table_org_name",
                type: "str_core_concedents_table_type",
                status: "str_core_concedents_table_status",
                createdAt: "str_core_concedents_table_created_at",
                empty: "str_core_concedents_table_empty",
                filter: "str_core_concedents_table_filter",
                filterType: "str_core_concedents_table_filter_type",
                filterStatus: "str_core_concedents_table_filter_status",
                actions: "str_core_concedents_table_actions",
            },
            blockOrganization: "str_core_concedents_block_organization",
            activateOrganization: "str_core_concedents_activate_organization",
            blockOrganizationConfirmTitle:
                "str_core_concedents_block_organization_confirm_title",
            blockOrganizationConfirmDescription:
                "str_core_concedents_block_organization_confirm_description",
            activateOrganizationConfirmTitle:
                "str_core_concedents_activate_organization_confirm_title",
            activateOrganizationConfirmDescription:
                "str_core_concedents_activate_organization_confirm_description",
            organizationBlocked: "str_core_concedents_organization_blocked",
            organizationActivated: "str_core_concedents_organization_activated",
            blockOrganizationFailed:
                "str_core_concedents_block_organization_failed",
            activateOrganizationFailed:
                "str_core_concedents_activate_organization_failed",
            nameHistory: {
                concedentNameTitle:
                    "str_core_concedents_name_history_concedent_name_title",
                organizationNameTitle:
                    "str_core_concedents_name_history_organization_name_title",
            },
            profile: {
                title: "str_core_concedents_profile_title",
                coreSectionTitle:
                    "str_core_concedents_profile_core_section_title",
                concedentAddressTitle:
                    "str_core_concedents_profile_concedent_address_title",
                serviceAddressTitle:
                    "str_core_concedents_profile_service_address_title",
                concedentType: "str_core_concedents_profile_concedent_type",
                concedentName: "str_core_concedents_profile_concedent_name",
                organizationName:
                    "str_core_concedents_profile_organization_name",
                district: "str_core_concedents_profile_district",
                municipality: "str_core_concedents_profile_municipality",
                settlement: "str_core_concedents_profile_settlement",
                nutsCode: "str_core_concedents_profile_nuts_code",
                postCode: "str_core_concedents_profile_post_code",
                address: "str_core_concedents_profile_address",
                email: "str_core_concedents_profile_email",
                emailPlaceholder:
                    "str_core_concedents_profile_email_placeholder",
                websiteUrl: "str_core_concedents_profile_website_url",
                websiteUrlPlaceholder:
                    "str_core_concedents_profile_website_url_placeholder",
                phoneNumber: "str_core_concedents_profile_phone_number",
                phoneNumberPlaceholder:
                    "str_core_concedents_profile_phone_number_placeholder",
                faxNumber: "str_core_concedents_profile_fax_number",
                faxNumberPlaceholder:
                    "str_core_concedents_profile_fax_number_placeholder",
                serviceName: "str_core_concedents_profile_service_name",
                noResults: "str_core_concedents_profile_no_results",
                emptyValue: "str_core_concedents_profile_empty_value",
                edit: "str_core_concedents_profile_edit",
                cancel: "str_core_concedents_profile_cancel",
                save: "str_core_concedents_profile_save",
                saving: "str_core_concedents_profile_saving",
                saved: "str_core_concedents_profile_saved",
                copyAddress: "str_core_concedents_profile_copy_address",
                copyAddressConfirmTitle:
                    "str_core_concedents_profile_copy_address_confirm_title",
                copyAddressConfirmBody:
                    "str_core_concedents_profile_copy_address_confirm_body",
                copyAddressConfirm:
                    "str_core_concedents_profile_copy_address_confirm",
            },
        },
        auth: {
            loginPageTitle: "str_core_auth_login_page_title",
            registerPageTitle: "str_core_auth_register_page_title",
            signInTitle: "str_core_auth_sign_in_title",
            officialSignInSubtitle: "str_core_auth_official_sign_in_subtitle",
            signInSubmit: "str_core_auth_sign_in_submit",
            signInWithQualifiedElectronicSignature:
                "str_core_auth_sign_in_with_qualified_electronic_signature",
            signingIn: "str_core_auth_signing_in",
            signOut: "str_core_auth_sign_out",
            uniqueIdentificationNumber:
                "str_core_auth_unique_identification_number",
            uniqueIdentificationNumberPlaceholder:
                "str_core_auth_unique_identification_number_placeholder",
            email: "str_core_auth_email",
            emailPlaceholder: "str_core_auth_email_placeholder",
            password: "str_core_auth_password",
            passwordPlaceholder: "str_core_auth_password_placeholder",
            developmentLoginHint: "str_core_auth_development_login_hint",
            invalidUniqueIdentificationNumber:
                "str_core_auth_invalid_unique_identification_number",
            invalidCredentials: "str_core_auth_invalid_credentials",
            userDoesNotExist: "str_core_auth_user_does_not_exist",
            developmentLoginDisabled:
                "str_core_auth_development_login_disabled",
            externalEauthNotConfigured:
                "str_core_auth_external_eauth_not_configured",
            eauthAuthenticationCancelled:
                "str_core_auth_eauth_authentication_cancelled",
            eauthContinueToProvider: "str_core_auth_eauth_continue_to_provider",
            eauthEmailAlreadyUsed: "str_core_auth_eauth_email_already_used",
            eauthEmailMissing: "str_core_auth_eauth_email_missing",
            eauthIdentifierNotSupported:
                "str_core_auth_eauth_identifier_not_supported",
            eauthOrganizationAccessRequired:
                "str_core_auth_eauth_organization_access_required",
            eauthRedirectingTitle: "str_core_auth_eauth_redirecting_title",
            eauthSignInFailed: "str_core_auth_eauth_sign_in_failed",
            registerTitle: "str_core_auth_register_title",
            registerSubtitle: "str_core_auth_register_subtitle",
            registerSubmit: "str_core_auth_register_submit",
            registering: "str_core_auth_registering",
            registerLinkPrompt: "str_core_auth_register_link_prompt",
            backToLogin: "str_core_auth_back_to_login",
            registerSubmitted: "str_core_auth_register_submitted",
            registrationFailed: "str_core_auth_registration_failed",
        },
        forbidden: {
            title: "str_core_forbidden_title",
            description: "str_core_forbidden_description",
        },
        unauthorized: {
            title: "str_core_unauthorized_title",
            description: "str_core_unauthorized_description",
        },
        notFound: {
            title: "str_core_not_found_title",
            description: "str_core_not_found_description",
        },
        noOrganization: {
            title: "str_core_no_organization_title",
            description: "str_core_no_organization_description",
            logout: "str_core_no_organization_logout",
        },
        institutionalFooter: {
            ministry: "str_core_institutional_footer_ministry",
            agency: "str_core_institutional_footer_agency",
            agencyEmail: "str_core_institutional_footer_agency_email",
            registrySystem: "str_core_institutional_footer_registry_system",
            centralInformationSystem:
                "str_core_institutional_footer_central_information_system",
            copyright: "str_core_institutional_footer_copyright",
            assistance: "str_core_institutional_footer_assistance",
            privacyPolicy: "str_core_institutional_footer_privacy_policy",
            feedback: "str_core_institutional_footer_feedback",
        },
        systemUsers: {
            title: "str_core_system_users_title",
            empty: "str_core_system_users_empty",
            table: {
                name: "str_core_system_users_table_name",
                email: "str_core_system_users_table_email",
                organization: "str_core_system_users_table_organization",
                createdAt: "str_core_system_users_table_created_at",
                status: "str_core_system_users_table_status",
                bannedAt: "str_core_system_users_table_banned_at",
                actions: "str_core_system_users_table_actions",
            },
            userStatus: {
                active: "str_core_system_users_status_active",
                blocked: "str_core_system_users_status_blocked",
            },
            blockUser: "str_core_system_users_block_user",
            activateUser: "str_core_system_users_activate_user",
            blockUserConfirmTitle:
                "str_core_system_users_block_user_confirm_title",
            blockUserConfirmDescription:
                "str_core_system_users_block_user_confirm_description",
            activateUserConfirmTitle:
                "str_core_system_users_activate_user_confirm_title",
            activateUserConfirmDescription:
                "str_core_system_users_activate_user_confirm_description",
            blockUserFailed: "str_core_system_users_block_user_failed",
            activateUserFailed: "str_core_system_users_activate_user_failed",
            userBlocked: "str_core_system_users_user_blocked",
            userActivated: "str_core_system_users_user_activated",
            errors: {
                userNotFound: "str_core_system_users_error_user_not_found",
                cannotBlockSelf:
                    "str_core_system_users_error_cannot_block_self",
            },
        },
        applicationLog: {
            title: "str_core_application_log_title",
            empty: "str_core_application_log_empty",
            total: "str_core_application_log_total",
            searchIn: "str_core_application_log_search_in",
            searchPlaceholder: "str_core_application_log_search_placeholder",
            clearSearch: "str_core_application_log_clear_search",
            clearFilters: "str_core_application_log_clear_filters",
            pageSize: "str_core_application_log_page_size",
            allModules: "str_core_application_log_all_modules",
            allActions: "str_core_application_log_all_actions",
            dateFrom: "str_core_application_log_date_from",
            dateTo: "str_core_application_log_date_to",
            export: "str_core_application_log_export",
            exportFileName: "str_core_application_log_export_file_name",
            exportSheetName: "str_core_application_log_export_sheet_name",
            scopes: {
                user: "str_core_application_log_scope_user",
                context: "str_core_application_log_scope_context",
                ipAddress: "str_core_application_log_scope_ip_address",
            },
            table: {
                name: "str_core_application_log_table_name",
                email: "str_core_application_log_table_email",
                action: "str_core_application_log_table_action",
                module: "str_core_application_log_table_module",
                context: "str_core_application_log_table_context",
                createdAt: "str_core_application_log_table_created_at",
                ipAddress: "str_core_application_log_table_ip_address",
            },
            modules: {
                user: "str_core_application_log_module_user",
                concedent: "str_core_application_log_module_concedent",
                organization: "str_core_application_log_module_organization",
                procedure: "str_core_application_log_module_procedure",
                concession: "str_core_application_log_module_concession",
                fileAndFolder:
                    "str_core_application_log_module_file_and_folder",
                publicContent: "str_core_application_log_module_public_content",
                news: "str_core_application_log_module_news",
                systemPage: "str_core_application_log_module_system_page",
                procedureBatchPreliminaryControl:
                    "str_core_application_log_module_procedure_batch_preliminary_control",
            },
            operations: {
                logIn: "str_core_application_log_operation_log_in",
                logOut: "str_core_application_log_operation_log_out",
                register: "str_core_application_log_operation_register",
                updateUserStatus:
                    "str_core_application_log_operation_update_user_status",
                createConcedent:
                    "str_core_application_log_operation_create_concedent",
                updateConcedent:
                    "str_core_application_log_operation_update_concedent",
                updateConcedentAsAdmin:
                    "str_core_application_log_operation_update_concedent_as_admin",
                updateEmployeeRoles:
                    "str_core_application_log_operation_update_employee_roles",
                updateEmployeeStatus:
                    "str_core_application_log_operation_update_employee_status",
                createOrganizationInvitation:
                    "str_core_application_log_operation_create_organization_invitation",
                cancelOrganizationInvitation:
                    "str_core_application_log_operation_cancel_organization_invitation",
                acceptOrganizationInvitation:
                    "str_core_application_log_operation_accept_organization_invitation",
                updateOrganizationStatus:
                    "str_core_application_log_operation_update_organization_status",
                createProcedure:
                    "str_core_application_log_operation_create_procedure",
                submitProcedureForPublication:
                    "str_core_application_log_operation_submit_procedure_for_publication",
                confirmProcedureGazettePublication:
                    "str_core_application_log_operation_confirm_procedure_gazette_publication",
                publishProcedureWithoutGazetteIssue:
                    "str_core_application_log_operation_publish_procedure_without_gazette_issue",
                recordProcedureGazetteIssue:
                    "str_core_application_log_operation_record_procedure_gazette_issue",
                createProcedureAmendment:
                    "str_core_application_log_operation_create_procedure_amendment",
                submitProcedureAmendmentForPublication:
                    "str_core_application_log_operation_submit_procedure_amendment_for_publication",
                discardProcedureAmendment:
                    "str_core_application_log_operation_discard_procedure_amendment",
                deleteProcedure:
                    "str_core_application_log_operation_delete_procedure",
                createProcedureComplaint:
                    "str_core_application_log_operation_create_procedure_complaint",
                recordProcedureComplaintDecision:
                    "str_core_application_log_operation_record_procedure_complaint_decision",
                addProcedureComplaintDecisionRulings:
                    "str_core_application_log_operation_add_procedure_complaint_decision_rulings",
                deleteProcedureComplaint:
                    "str_core_application_log_operation_delete_procedure_complaint",
                publishProcedureComplaint:
                    "str_core_application_log_operation_publish_procedure_complaint",
                suspendProcedure:
                    "str_core_application_log_operation_suspend_procedure",
                resumeProcedureFromSuspension:
                    "str_core_application_log_operation_resume_procedure_from_suspension",
                generateOpeningDecisionDocument:
                    "str_core_application_log_operation_generate_opening_decision_document",
                signOpeningDecision:
                    "str_core_application_log_operation_sign_opening_decision",
                generateAmendmentDecisionDocument:
                    "str_core_application_log_operation_generate_amendment_decision_document",
                signAmendmentDecision:
                    "str_core_application_log_operation_sign_amendment_decision",
                createTerminationDecision:
                    "str_core_application_log_operation_create_termination_decision",
                generateTerminationDecisionDocument:
                    "str_core_application_log_operation_generate_termination_decision_document",
                signTerminationDecision:
                    "str_core_application_log_operation_sign_termination_decision",
                deleteTerminationDecision:
                    "str_core_application_log_operation_delete_termination_decision",
                createSelectionDecision:
                    "str_core_application_log_operation_create_selection_decision",
                generateSelectionDecisionDocument:
                    "str_core_application_log_operation_generate_selection_decision_document",
                signSelectionDecision:
                    "str_core_application_log_operation_sign_selection_decision",
                deleteSelectionDecision:
                    "str_core_application_log_operation_delete_selection_decision",
                createSecondRankSelectionDecision:
                    "str_core_application_log_operation_create_second_rank_selection_decision",
                generateSecondRankSelectionDecisionDocument:
                    "str_core_application_log_operation_generate_second_rank_selection_decision_document",
                signSecondRankSelectionDecision:
                    "str_core_application_log_operation_sign_second_rank_selection_decision",
                deleteSecondRankSelectionDecision:
                    "str_core_application_log_operation_delete_second_rank_selection_decision",
                terminateProcedure:
                    "str_core_application_log_operation_terminate_procedure",
                completeProcedure:
                    "str_core_application_log_operation_complete_procedure",
                attachProcedureBatchClosingDocument:
                    "str_core_application_log_operation_attach_procedure_batch_closing_document",
                saveProcedureBatchClosingReport:
                    "str_core_application_log_operation_save_procedure_batch_closing_report",
                closeProcedureBatch:
                    "str_core_application_log_operation_close_procedure_batch",
                migratedProcedureBasicDataEnriched:
                    "str_core_application_log_operation_migrated_procedure_basic_data_enriched",
                createConcession:
                    "str_core_application_log_operation_create_concession",
                submitConcessionForPublication:
                    "str_core_application_log_operation_submit_concession_for_publication",
                confirmConcessionGazettePublication:
                    "str_core_application_log_operation_confirm_concession_gazette_publication",
                publishConcessionWithoutGazetteIssue:
                    "str_core_application_log_operation_publish_concession_without_gazette_issue",
                recordConcessionGazetteIssue:
                    "str_core_application_log_operation_record_concession_gazette_issue",
                withdrawConcessionPublication:
                    "str_core_application_log_operation_withdraw_concession_publication",
                terminateConcession:
                    "str_core_application_log_operation_terminate_concession",
                createConcessionAmendment:
                    "str_core_application_log_operation_create_concession_amendment",
                discardConcessionAmendment:
                    "str_core_application_log_operation_discard_concession_amendment",
                deleteConcession:
                    "str_core_application_log_operation_delete_concession",
                submitConcessionAmendmentForPublication:
                    "str_core_application_log_operation_submit_concession_amendment_for_publication",
                applyConcessionAmendment:
                    "str_core_application_log_operation_apply_concession_amendment",
                createConcessionAmendmentNotice:
                    "str_core_application_log_operation_create_concession_amendment_notice",
                deleteConcessionAmendmentNotice:
                    "str_core_application_log_operation_delete_concession_amendment_notice",
                createConcessionLotFormAmendment:
                    "str_core_application_log_operation_create_concession_lot_form_amendment",
                deleteConcessionLotFormAmendment:
                    "str_core_application_log_operation_delete_concession_lot_form_amendment",
                createConcessionEnrichmentWorkingCopy:
                    "str_core_application_log_operation_create_concession_enrichment_working_copy",
                deleteConcessionAwardNotice:
                    "str_core_application_log_operation_delete_concession_award_notice",
                deleteProcedureOpeningNotice:
                    "str_core_application_log_operation_delete_procedure_opening_notice",
                withdrawHeldConcessionPublications:
                    "str_core_application_log_operation_withdraw_held_concession_publications",
                createConcessionTerminationInfo:
                    "str_core_application_log_operation_create_concession_termination_info",
                generateConcessionTerminationInfoDocument:
                    "str_core_application_log_operation_generate_concession_termination_info_document",
                attachConcessionTerminationInfoSignedDocument:
                    "str_core_application_log_operation_attach_concession_termination_info_signed_document",
                removeConcessionTerminationInfoSignedDocument:
                    "str_core_application_log_operation_remove_concession_termination_info_signed_document",
                publishConcessionTerminationInfo:
                    "str_core_application_log_operation_publish_concession_termination_info",
                deleteConcessionTerminationInfo:
                    "str_core_application_log_operation_delete_concession_termination_info",
                migratedConcessionBasicDataEnriched:
                    "str_core_application_log_operation_migrated_concession_basic_data_enriched",
                createFolder:
                    "str_core_application_log_operation_create_folder",
                renameFolder:
                    "str_core_application_log_operation_rename_folder",
                deleteFolder:
                    "str_core_application_log_operation_delete_folder",
                changeFolderVisibility:
                    "str_core_application_log_operation_change_folder_visibility",
                updateFolderAccess:
                    "str_core_application_log_operation_update_folder_access",
                createFileEntry:
                    "str_core_application_log_operation_create_file_entry",
                renameFileEntry:
                    "str_core_application_log_operation_rename_file_entry",
                deleteFileEntry:
                    "str_core_application_log_operation_delete_file_entry",
                changeFileVisibility:
                    "str_core_application_log_operation_change_file_visibility",
                createPublicContentItem:
                    "str_core_application_log_operation_create_public_content_item",
                updatePublicContentItem:
                    "str_core_application_log_operation_update_public_content_item",
                deletePublicContentItem:
                    "str_core_application_log_operation_delete_public_content_item",
                updatePublicContentItemVisibility:
                    "str_core_application_log_operation_update_public_content_item_visibility",
                createNewsArticle:
                    "str_core_application_log_operation_create_news_article",
                updateNewsArticle:
                    "str_core_application_log_operation_update_news_article",
                deleteNewsArticle:
                    "str_core_application_log_operation_delete_news_article",
                changeNewsArticleVisibility:
                    "str_core_application_log_operation_change_news_article_visibility",
                updateSystemPage:
                    "str_core_application_log_operation_update_system_page",
                createProcedureBatchPreliminaryControl:
                    "str_core_application_log_operation_create_procedure_batch_preliminary_control",
                renameProcedureBatchPreliminaryControl:
                    "str_core_application_log_operation_rename_procedure_batch_preliminary_control",
                deleteProcedureBatchPreliminaryControl:
                    "str_core_application_log_operation_delete_procedure_batch_preliminary_control",
                generateProcedureBatchPreliminaryControlDocument:
                    "str_core_application_log_operation_generate_procedure_batch_preliminary_control_document",
            },
        },
    },
    procedures: {
        errors: {
            notFound: "str_procedures_errors_not_found",
            missingRegistryFileNumber:
                "str_procedures_errors_missing_registry_file_number",
            forbidden: "str_procedures_errors_forbidden",
            notInDraftStatus: "str_procedures_errors_not_in_draft_status",
            invalidStatusTransition:
                "str_procedures_errors_invalid_status_transition",
            invalidSubjectTypeCombination:
                "str_procedures_errors_invalid_subject_type_combination",
            socialSpecificRequiresSocialAnnex3:
                "str_procedures_errors_social_specific_requires_social_annex3",
            awardCriteriaWeightsMustSum100:
                "str_procedures_errors_award_criteria_weights_must_sum_100",
            submissionDeadlineMustBeFuture:
                "str_procedures_errors_submission_deadline_must_be_future",
            settlementNotInMunicipality:
                "str_procedures_errors_settlement_not_in_municipality",
            announcementTypeNotAllowedForThreshold:
                "str_procedures_errors_announcement_type_not_allowed_for_threshold",
            entryConditionsMustBeEmpty:
                "str_procedures_errors_entry_conditions_must_be_empty",
            openingDecisionNotEditable:
                "str_procedures_errors_opening_decision_not_editable",
            openingDecisionNotApproved:
                "str_procedures_errors_opening_decision_not_approved",
            openingDecisionNotReadyForApproval:
                "str_procedures_errors_opening_decision_not_ready_for_approval",
            preliminaryControlNotAllowedBelowThreshold:
                "str_procedures_errors_preliminary_control_not_allowed_below_threshold",
            openingDecisionSigned:
                "str_procedures_errors_opening_decision_signed",
            openingDecisionNotSigned:
                "str_procedures_errors_opening_decision_not_signed",
            openingDecisionCannotBeSigned:
                "str_procedures_errors_opening_decision_cannot_be_signed",
            signatoryNameTooFewWords:
                "str_procedures_errors_signatory_name_too_few_words",
            decisionDateMustNotBeInFuture:
                "str_procedures_errors_decision_date_must_not_be_in_future",
            approvalActDateMustNotBeInFuture:
                "str_procedures_errors_approval_act_date_must_not_be_in_future",
            signedDecisionFileInvalidType:
                "str_procedures_errors_signed_decision_file_invalid_type",
            signedDecisionFileTooLarge:
                "str_procedures_errors_signed_decision_file_too_large",
            publicationFormNotReadyToSubmit:
                "str_procedures_errors_publication_form_not_ready_to_submit",
            publicationNumberGrantorTypeUnsupported:
                "str_procedures_errors_publication_number_grantor_type_unsupported",
            publicationNumberSubjectTypeUnsupported:
                "str_procedures_errors_publication_number_subject_type_unsupported",
            publicationNumberSequenceMissing:
                "str_procedures_errors_publication_number_sequence_missing",
            batchNotFound: "str_procedures_errors_batch_not_found",
            batchNotOpen: "str_procedures_errors_batch_not_open",
            batchNotClosable: "str_procedures_errors_batch_not_closable",
            batchClosingDocumentRequired:
                "str_procedures_errors_batch_closing_document_required",
            batchClosed: "str_procedures_errors_batch_closed",
            batchClosingReminderNotDue:
                "str_procedures_errors_batch_closing_reminder_not_due",
            closingReportIncomplete:
                "str_procedures_errors_closing_report_incomplete",
            closingReportSubmitted:
                "str_procedures_errors_closing_report_submitted",
            closingReportRequired:
                "str_procedures_errors_closing_report_required",
            closingReportNotEditable:
                "str_procedures_errors_closing_report_not_editable",
            closingReportChanged:
                "str_procedures_errors_closing_report_changed",
            procedureDocumentNotFound:
                "str_procedures_errors_procedure_document_not_found",
            procedureDocumentDeleted:
                "str_procedures_errors_procedure_document_deleted",
            procedureDocumentAlreadyDeleted:
                "str_procedures_errors_procedure_document_already_deleted",
            procedureDocumentLastRequiredCannotBeDeleted:
                "str_procedures_errors_procedure_document_last_required_cannot_be_deleted",
            procedureDocumentRequiredTypeMissing:
                "str_procedures_errors_procedure_document_required_type_missing",
            procedureDocumentEntryNotFound:
                "str_procedures_errors_procedure_document_entry_not_found",
            amendmentRequiresOpenSubmission:
                "str_procedures_errors_amendment_requires_open_submission",
            procedureDocumentActiveVersionCannotBeHidden:
                "str_procedures_errors_procedure_document_active_version_cannot_be_hidden",
            amendmentRequiresLiveProcedure:
                "str_procedures_errors_amendment_requires_live_procedure",
            amendmentAlreadyExists:
                "str_procedures_errors_amendment_already_exists",
            amendmentCannotGoLive:
                "str_procedures_errors_amendment_cannot_go_live",
            openingNoticeFormChoiceMissing:
                "str_procedures_errors_opening_notice_form_choice_missing",
            openingNoticeFormNotApplicable:
                "str_procedures_errors_opening_notice_form_not_applicable",
            openingNoticeSubjectMissing:
                "str_procedures_errors_opening_notice_subject_missing",
            subjectLockedByOpeningNotice:
                "str_procedures_errors_subject_locked_by_opening_notice",
            openingNoticeNotDeletable:
                "str_procedures_errors_opening_notice_not_deletable",
            notAnAmendment: "str_procedures_errors_not_an_amendment",
            amendmentHasLivePublication:
                "str_procedures_errors_amendment_has_live_publication",
            amendmentDiscardRequiresDraft:
                "str_procedures_errors_amendment_discard_requires_draft",
            amendmentCannotBeDeleted:
                "str_procedures_errors_amendment_cannot_be_deleted",
            corrigendumRequiresPublishedNotice:
                "str_procedures_errors_corrigendum_requires_published_notice",
            corrigendumRequiresNoticeIdentity:
                "str_procedures_errors_corrigendum_requires_notice_identity",
            corrigendumNotSupportedForNotice:
                "str_procedures_errors_corrigendum_not_supported_for_notice",
            decisionRequiresPublication:
                "str_procedures_errors_decision_requires_publication",
            procedureDocumentsLockedByAmendment:
                "str_procedures_errors_procedure_documents_locked_by_amendment",
            procedureDocumentsChangeRequiresAmendment:
                "str_procedures_errors_procedure_documents_change_requires_amendment",
            amendmentDecisionNotEditable:
                "str_procedures_errors_amendment_decision_not_editable",
            amendmentDecisionNotReadyForDownload:
                "str_procedures_errors_amendment_decision_not_ready_for_download",
            amendmentDecisionCannotBeSigned:
                "str_procedures_errors_amendment_decision_cannot_be_signed",
            amendmentDecisionNotSigned:
                "str_procedures_errors_amendment_decision_not_signed",
            legalBasisCorrectionRequired:
                "str_procedures_errors_legal_basis_correction_required",
            documentationChangesRequired:
                "str_procedures_errors_documentation_changes_required",
            amendmentDocumentationChangeMissing:
                "str_procedures_errors_amendment_documentation_change_missing",
            terminationDecisionNotEditable:
                "str_procedures_errors_termination_decision_not_editable",
            terminationDecisionNotApproved:
                "str_procedures_errors_termination_decision_not_approved",
            terminationDecisionNotReadyForApproval:
                "str_procedures_errors_termination_decision_not_ready_for_approval",
            terminationDecisionSigned:
                "str_procedures_errors_termination_decision_signed",
            terminationDecisionNotDeletable:
                "str_procedures_errors_termination_decision_not_deletable",
            terminationDecisionNotSigned:
                "str_procedures_errors_termination_decision_not_signed",
            terminationDecisionCannotBeSigned:
                "str_procedures_errors_termination_decision_cannot_be_signed",
            terminationDecisionAlreadyExists:
                "str_procedures_errors_termination_decision_already_exists",
            terminationDecisionNotFound:
                "str_procedures_errors_termination_decision_not_found",
            terminationLegalBasisNotAvailable:
                "str_procedures_errors_termination_legal_basis_not_available",
            terminationNewProcedureDataMustBeEmpty:
                "str_procedures_errors_termination_new_procedure_data_must_be_empty",
            terminationRepeatProcedureDataMustBeEmpty:
                "str_procedures_errors_termination_repeat_procedure_data_must_be_empty",
            terminationContractEntryConditionsMustBeEmpty:
                "str_procedures_errors_termination_contract_entry_conditions_must_be_empty",
            terminationChangesMustBeEmpty:
                "str_procedures_errors_termination_changes_must_be_empty",
            procedureNotTerminable:
                "str_procedures_errors_procedure_not_terminable",
            complaintRequiresOpenProcedure:
                "str_procedures_errors_complaint_requires_open_procedure",
            complaintDeleteRequiresDraft:
                "str_procedures_errors_complaint_delete_requires_draft",
            complaintPublishRequiresFilled:
                "str_procedures_errors_complaint_publish_requires_filled",
            complaintAdditionalDocumentsLimit:
                "str_procedures_errors_complaint_additional_documents_limit",
            complaintAdditionalDocumentDuplicate:
                "str_procedures_errors_complaint_additional_document_duplicate",
            complaintSubmitDateMustNotBeInFuture:
                "str_procedures_errors_complaint_submit_date_must_not_be_in_future",
            complaintReceiptDateMustNotBeInFuture:
                "str_procedures_errors_complaint_receipt_date_must_not_be_in_future",
            complaintReceiptDateBeforeSubmitDate:
                "str_procedures_errors_complaint_receipt_date_before_submit_date",
            complaintSubjectRequired:
                "str_procedures_errors_complaint_subject_required",
            complaintDecisionRequiresPublished:
                "str_procedures_errors_complaint_decision_requires_published",
            complaintDocumentAlreadyAttached:
                "str_procedures_errors_complaint_document_already_attached",
            complaintDecisionDateMustNotBeInFuture:
                "str_procedures_errors_complaint_decision_date_must_not_be_in_future",
            complaintDecisionDateBeforeReceiptDate:
                "str_procedures_errors_complaint_decision_date_before_receipt_date",
            procedureSuspensionRequiresOpenStatus:
                "str_procedures_errors_procedure_suspension_requires_open_status",
            amendmentCannotBeSuspended:
                "str_procedures_errors_amendment_cannot_be_suspended",
            concessionaireSelectionDecisionNotEditable:
                "str_procedures_errors_concessionaire_selection_decision_not_editable",
            concessionaireSelectionDecisionNotReadyForDownload:
                "str_procedures_errors_concessionaire_selection_decision_not_ready_for_download",
            concessionaireSelectionDecisionNotReadyForSign:
                "str_procedures_errors_concessionaire_selection_decision_not_ready_for_sign",
            concessionaireSelectionDecisionCannotBeSigned:
                "str_procedures_errors_concessionaire_selection_decision_cannot_be_signed",
            concessionaireSelectionDecisionSigned:
                "str_procedures_errors_concessionaire_selection_decision_signed",
            concessionaireSelectionDecisionNotSigned:
                "str_procedures_errors_concessionaire_selection_decision_not_signed",
            concessionaireSelectionDecisionAlreadyExists:
                "str_procedures_errors_concessionaire_selection_decision_already_exists",
            concessionaireSelectionDecisionNotSignedYet:
                "str_procedures_errors_concessionaire_selection_decision_not_signed_yet",
            secondRankConcessionaireSelectionDecisionAlreadyExists:
                "str_procedures_errors_second_rank_concessionaire_selection_decision_already_exists",
            concessionaireSelectionDecisionNotDeletable:
                "str_procedures_errors_concessionaire_selection_decision_not_deletable",
            concessionaireSelectionRequiresOpenProcedure:
                "str_procedures_errors_concessionaire_selection_requires_open_procedure",
            technicalFunctionalRequirementsRequired:
                "str_procedures_errors_technical_functional_requirements_required",
            legalRequirementsRequired:
                "str_procedures_errors_legal_requirements_required",
            groupMembersRequired:
                "str_procedures_errors_group_members_required",
            groupDataMustBeEmpty:
                "str_procedures_errors_group_data_must_be_empty",
            procedureResumeRequiresSuspension:
                "str_procedures_errors_procedure_resume_requires_suspension",
            amendmentOriginalTerminated:
                "str_procedures_errors_amendment_original_terminated",
            amendmentOriginalChangedDuringApply:
                "str_procedures_errors_amendment_original_changed_during_apply",
            stateGazetteIssueDateInFuture:
                "str_procedures_errors_state_gazette_issue_date_in_future",
            publicationNotAwaitingConfirmation:
                "str_procedures_errors_publication_not_awaiting_confirmation",
            stateGazetteIssueNotPending:
                "str_procedures_errors_state_gazette_issue_not_pending",
            corrigendumNoticeDocumentNotAttachable:
                "str_procedures_errors_corrigendum_notice_document_not_attachable",
            corrigendumAmendmentDecisionAlreadyLinked:
                "str_procedures_errors_corrigendum_amendment_decision_already_linked",
            corrigendumNoticeDecisionNotFound:
                "str_procedures_errors_corrigendum_notice_decision_not_found",
        },
        amendment: {
            banner: "str_procedures_amendment_banner",
            existingBanner: "str_procedures_amendment_existing_banner",
            actions: "str_procedures_amendment_actions",
            create: "str_procedures_amendment_create",
            creating: "str_procedures_amendment_creating",
            created: "str_procedures_amendment_created",
            goTo: "str_procedures_amendment_go_to",
            goToDraft: "str_procedures_amendment_go_to_draft",
            goToOriginal: "str_procedures_amendment_go_to_original",
            applying: "str_procedures_amendment_applying",
            discard: "str_procedures_amendment_discard",
            discarding: "str_procedures_amendment_discarding",
            discarded: "str_procedures_amendment_discarded",
            discardConfirmTitle:
                "str_procedures_amendment_discard_confirm_title",
            discardConfirmDescription:
                "str_procedures_amendment_discard_confirm_description",
        },
        delete: {
            action: "str_procedures_delete_action",
            deleting: "str_procedures_delete_deleting",
            deleted: "str_procedures_delete_deleted",
            confirmTitle: "str_procedures_delete_confirm_title",
            confirmDescription: "str_procedures_delete_confirm_description",
        },
        resultingConcession: {
            title: "str_procedures_resulting_concession_title",
            titleWithNumber:
                "str_procedures_resulting_concession_title_with_number",
            goToConcession:
                "str_procedures_resulting_concession_go_to_concession",
        },
        amendmentComparison: {
            triggerButton: "str_procedures_amendment_comparison_trigger_button",
            dialogTitle: "str_procedures_amendment_comparison_dialog_title",
            noChanges: "str_procedures_amendment_comparison_no_changes",
            fieldLabel: "str_procedures_amendment_comparison_field_label",
            oldValueLabel:
                "str_procedures_amendment_comparison_old_value_label",
            newValueLabel:
                "str_procedures_amendment_comparison_new_value_label",
            basicData: {
                sectionTitle:
                    "str_procedures_amendment_comparison_basic_data_section_title",
            },
            publicationForm: {
                sectionTitle:
                    "str_procedures_amendment_comparison_publication_form_section_title",
                notStarted:
                    "str_procedures_amendment_comparison_publication_form_not_started",
            },
            documents: {
                sectionTitle:
                    "str_procedures_amendment_comparison_documents_section_title",
                versionUploadedOn:
                    "str_procedures_amendment_comparison_documents_version_uploaded_on",
            },
            pdf: {
                downloadButton:
                    "str_procedures_amendment_comparison_pdf_download_button",
                downloading:
                    "str_procedures_amendment_comparison_pdf_downloading",
                exportFailed:
                    "str_procedures_amendment_comparison_pdf_export_failed",
                generatedAtLabel:
                    "str_procedures_amendment_comparison_pdf_generated_at_label",
            },
        },
        publication: {
            title: "str_procedures_publication_title",
            empty: "str_procedures_publication_empty",
            migratedNoticeInDocuments:
                "str_procedures_publication_migrated_notice_in_documents",
            create: "str_procedures_publication_create",
            creating: "str_procedures_publication_creating",
            created: "str_procedures_publication_created",
            save: "str_procedures_publication_save",
            saving: "str_procedures_publication_saving",
            validate: "str_procedures_publication_validate",
            validating: "str_procedures_publication_validating",
            valid: "str_procedures_publication_valid",
            invalid: "str_procedures_publication_invalid",
            submit: "str_procedures_publication_submit",
            submitting: "str_procedures_publication_submitting",
            submitted: "str_procedures_publication_submitted",
            validationIssuesTitle:
                "str_procedures_publication_validation_issues_title",
            validationSeverityError:
                "str_procedures_publication_validation_severity_error",
            validationSeverityWarning:
                "str_procedures_publication_validation_severity_warning",
            formNames: {
                tedCn19: "str_procedures_publication_form_names_ted_cn19",
                tedCn19Corrigendum:
                    "str_procedures_publication_form_names_ted_cn19_corrigendum",
                tedPinCfcSocial14:
                    "str_procedures_publication_form_names_ted_pin_cfc_social14",
                tedPinCfcSocial14Corrigendum:
                    "str_procedures_publication_form_names_ted_pin_cfc_social14_corrigendum",
                bgp001: "str_procedures_publication_form_names_bgp001",
                bgp001CorrigendumNotice:
                    "str_procedures_publication_form_names_bgp001_corrigendum_notice",
                bgp001CorrigendumConsolidated:
                    "str_procedures_publication_form_names_bgp001_corrigendum_consolidated",
                repeatProcedureNotice:
                    "str_procedures_publication_form_names_repeat_procedure_notice",
                repeatProcedureNoticeCorrigendum:
                    "str_procedures_publication_form_names_repeat_procedure_notice_corrigendum",
            },
            regimeChoice: {
                title: "str_procedures_publication_regime_choice_title",
                explanation:
                    "str_procedures_publication_regime_choice_explanation",
                warning: "str_procedures_publication_regime_choice_warning",
                label: "str_procedures_publication_regime_choice_label",
                lightExplanation:
                    "str_procedures_publication_regime_choice_light_explanation",
                standardExplanation:
                    "str_procedures_publication_regime_choice_standard_explanation",
                confirm: "str_procedures_publication_regime_choice_confirm",
            },
            exportConsolidatedVersion:
                "str_procedures_publication_export_consolidated_version",
            deleteOpeningNotice:
                "str_procedures_publication_delete_opening_notice",
            deleteOpeningNoticeTitle:
                "str_procedures_publication_delete_opening_notice_title",
            deleteOpeningNoticeDescription:
                "str_procedures_publication_delete_opening_notice_description",
            deletingOpeningNotice:
                "str_procedures_publication_deleting_opening_notice",
            deleteOpeningNoticeDone:
                "str_procedures_publication_delete_opening_notice_done",
            notAvailable: "str_procedures_publication_not_available",
            stateGazette: {
                title: "str_procedures_publication_state_gazette_title",
                description:
                    "str_procedures_publication_state_gazette_description",
                amendmentDescription:
                    "str_procedures_publication_state_gazette_amendment_description",
                awaitingSubmission:
                    "str_procedures_publication_state_gazette_awaiting_submission",
                issueNumber:
                    "str_procedures_publication_state_gazette_issue_number",
                issueDate:
                    "str_procedures_publication_state_gazette_issue_date",
                confirm: "str_procedures_publication_state_gazette_confirm",
                confirming:
                    "str_procedures_publication_state_gazette_confirming",
                confirmed: "str_procedures_publication_state_gazette_confirmed",
                withdraw: "str_procedures_publication_state_gazette_withdraw",
                withdrawing:
                    "str_procedures_publication_state_gazette_withdrawing",
                withdrawn: "str_procedures_publication_state_gazette_withdrawn",
                awaitingBadge:
                    "str_procedures_publication_state_gazette_awaiting_badge",
                publishedIn:
                    "str_procedures_publication_state_gazette_published_in",
                issueSummary:
                    "str_procedures_publication_state_gazette_issue_summary",
                publishWithoutIssue:
                    "str_procedures_publication_state_gazette_publish_without_issue",
                publishingWithoutIssue:
                    "str_procedures_publication_state_gazette_publishing_without_issue",
                publishWithoutIssueTitle:
                    "str_procedures_publication_state_gazette_publish_without_issue_title",
                publishWithoutIssueDescription:
                    "str_procedures_publication_state_gazette_publish_without_issue_description",
                publishWithoutIssueAmendmentDescription:
                    "str_procedures_publication_state_gazette_publish_without_issue_amendment_description",
                publishedWithoutIssue:
                    "str_procedures_publication_state_gazette_published_without_issue",
                publishedAmendmentWithoutIssue:
                    "str_procedures_publication_state_gazette_published_amendment_without_issue",
                deferredTitle:
                    "str_procedures_publication_state_gazette_deferred_title",
                deferredTitleWithNumber:
                    "str_procedures_publication_state_gazette_deferred_title_with_number",
                deferredDescription:
                    "str_procedures_publication_state_gazette_deferred_description",
                deferredAmendmentDescription:
                    "str_procedures_publication_state_gazette_deferred_amendment_description",
                record: "str_procedures_publication_state_gazette_record",
                recording: "str_procedures_publication_state_gazette_recording",
                recorded: "str_procedures_publication_state_gazette_recorded",
            },
            publishing: {
                intro: "str_procedures_publication_publishing_intro",
                stepReady: "str_procedures_publication_publishing_step_ready",
                stepIncomplete:
                    "str_procedures_publication_publishing_step_incomplete",
                stepUnavailable:
                    "str_procedures_publication_publishing_step_unavailable",
                missingFields:
                    "str_procedures_publication_publishing_missing_fields",
                goToStep: "str_procedures_publication_publishing_go_to_step",
                publish: "str_procedures_publication_publishing_publish",
                publishing: "str_procedures_publication_publishing_publishing",
                published: "str_procedures_publication_publishing_published",
                confirmTitle:
                    "str_procedures_publication_publishing_confirm_title",
                confirmDescription:
                    "str_procedures_publication_publishing_confirm_description",
                blockedTitle:
                    "str_procedures_publication_publishing_blocked_title",
                blockedDescription:
                    "str_procedures_publication_publishing_blocked_description",
                formNotValidated:
                    "str_procedures_publication_publishing_form_not_validated",
                formValidated:
                    "str_procedures_publication_publishing_form_validated",
                awaitingTitle:
                    "str_procedures_publication_publishing_awaiting_title",
                awaitingTedDescription:
                    "str_procedures_publication_publishing_awaiting_ted_description",
                awaitingRegistryDescription:
                    "str_procedures_publication_publishing_awaiting_registry_description",
                publishedTitle:
                    "str_procedures_publication_publishing_published_title",
                publishedTedDescription:
                    "str_procedures_publication_publishing_published_ted_description",
                publishedRegistryDescription:
                    "str_procedures_publication_publishing_published_registry_description",
                tedDestinationDescription:
                    "str_procedures_publication_publishing_ted_destination_description",
                registryDestinationDescription:
                    "str_procedures_publication_publishing_registry_destination_description",
                awaitingRepeatNoticeRegistryDescription:
                    "str_procedures_publication_publishing_awaiting_repeat_notice_registry_description",
                publishedRepeatNoticeRegistryDescription:
                    "str_procedures_publication_publishing_published_repeat_notice_registry_description",
            },
            amendmentPublishing: {
                intro: "str_procedures_publication_amendment_publishing_intro",
                corrigendumStep:
                    "str_procedures_publication_amendment_publishing_corrigendum_step",
                publish:
                    "str_procedures_publication_amendment_publishing_publish",
                publishing:
                    "str_procedures_publication_amendment_publishing_publishing",
                published:
                    "str_procedures_publication_amendment_publishing_published",
                submittedAwaitingGazette:
                    "str_procedures_publication_amendment_publishing_submitted_awaiting_gazette",
                confirmTitle:
                    "str_procedures_publication_amendment_publishing_confirm_title",
                confirmDescription:
                    "str_procedures_publication_amendment_publishing_confirm_description",
                blockedTitle:
                    "str_procedures_publication_amendment_publishing_blocked_title",
                blockedDescription:
                    "str_procedures_publication_amendment_publishing_blocked_description",
                awaitingTitle:
                    "str_procedures_publication_amendment_publishing_awaiting_title",
                awaitingTedDescription:
                    "str_procedures_publication_amendment_publishing_awaiting_ted_description",
                awaitingRegistryDescription:
                    "str_procedures_publication_amendment_publishing_awaiting_registry_description",
                publishedTitle:
                    "str_procedures_publication_amendment_publishing_published_title",
                publishedTedDescription:
                    "str_procedures_publication_amendment_publishing_published_ted_description",
                publishedRegistryDescription:
                    "str_procedures_publication_amendment_publishing_published_registry_description",
                tedDestinationDescription:
                    "str_procedures_publication_amendment_publishing_ted_destination_description",
                registryDestinationDescription:
                    "str_procedures_publication_amendment_publishing_registry_destination_description",
                mergeNotice: {
                    title: "str_procedures_publication_amendment_publishing_merge_notice_title",
                    description:
                        "str_procedures_publication_amendment_publishing_merge_notice_description",
                    waitHint:
                        "str_procedures_publication_amendment_publishing_merge_notice_wait_hint",
                    close: "str_procedures_publication_amendment_publishing_merge_notice_close",
                },
            },
            corrigendumEmpty: "str_procedures_publication_corrigendum_empty",
            publishedAt: "str_procedures_publication_published_at",
            correctsPublication:
                "str_procedures_publication_corrects_publication",
            publicationNumber: "str_procedures_publication_publication_number",
            actions: "str_procedures_publication_actions",
            createCorrigendum: "str_procedures_publication_create_corrigendum",
            creatingCorrigendum:
                "str_procedures_publication_creating_corrigendum",
            corrigendumCreated:
                "str_procedures_publication_corrigendum_created",
        },
        myProcedures: {
            title: "str_procedures_my_procedures_title",
            table: {
                name: "str_procedures_my_procedures_table_name",
                aboveEuThreshold:
                    "str_procedures_my_procedures_table_above_eu_threshold",
                publicationNumber:
                    "str_procedures_my_procedures_table_publication_number",
                status: "str_procedures_my_procedures_table_status",
                createdAt: "str_procedures_my_procedures_table_created_at",
                empty: "str_procedures_my_procedures_table_empty",
                filter: "str_procedures_my_procedures_table_filter",
                filterStatus:
                    "str_procedures_my_procedures_table_filter_status",
            },
            euThreshold: {
                above: "str_procedures_my_procedures_eu_threshold_above",
                below: "str_procedures_my_procedures_eu_threshold_below",
            },
            publicationNumber:
                "str_procedures_my_procedures_publication_number",
            statuses: {
                draft: "str_procedures_my_procedures_status_draft",
                pendingPublication:
                    "str_procedures_my_procedures_status_pending_publication",
                open: "str_procedures_my_procedures_status_open",
                suspended: "str_procedures_my_procedures_status_suspended",
                completed: "str_procedures_my_procedures_status_completed",
                terminated: "str_procedures_my_procedures_status_terminated",
                deleted: "str_procedures_my_procedures_status_deleted",
            },
            create: {
                open: "str_procedures_my_procedures_create_open",
                title: "str_procedures_my_procedures_create_title",
                concessionName:
                    "str_procedures_my_procedures_create_concession_name",
                isAboveEuropeanThreshold:
                    "str_procedures_my_procedures_create_is_above_european_threshold",
                aboveEuropeanThreshold:
                    "str_procedures_my_procedures_create_above_european_threshold",
                belowEuropeanThreshold:
                    "str_procedures_my_procedures_create_below_european_threshold",
                concessionKind:
                    "str_procedures_my_procedures_create_concession_kind",
                singleConcedent:
                    "str_procedures_my_procedures_create_single_concedent",
                jointConcession:
                    "str_procedures_my_procedures_create_joint_concession",
                jointConcedent:
                    "str_procedures_my_procedures_create_joint_concedent",
                jointConcedentPlaceholder:
                    "str_procedures_my_procedures_create_joint_concedent_placeholder",
                jointConcedentNoResults:
                    "str_procedures_my_procedures_create_joint_concedent_no_results",
                jointConcedentRequired:
                    "str_procedures_my_procedures_create_joint_concedent_required",
                submit: "str_procedures_my_procedures_create_submit",
                submitting: "str_procedures_my_procedures_create_submitting",
                close: "str_procedures_my_procedures_create_close",
                created: "str_procedures_my_procedures_create_created",
                profileRequired: {
                    title: "str_procedures_my_procedures_create_profile_required_title",
                    description:
                        "str_procedures_my_procedures_create_profile_required_description",
                    goToProfile:
                        "str_procedures_my_procedures_create_profile_required_go_to_profile",
                },
            },
        },
        publicRegister: {
            landingSearch: {
                submit: "str_procedures_public_register_landing_submit",
            },
            resultRange: "str_procedures_public_register_result_range",
            empty: "str_procedures_public_register_empty",
            openSearch: "str_procedures_public_register_open_search",
            concessionKinds: {
                state: "str_procedures_public_register_concession_kind_state",
                municipal:
                    "str_procedures_public_register_concession_kind_municipal",
                joint: "str_procedures_public_register_concession_kind_joint",
            },
            card: {
                publicationNumberAndDate:
                    "str_procedures_public_register_card_publication_number_and_date",
                relatedConcession:
                    "str_procedures_public_register_card_related_concession",
                europeanThreshold:
                    "str_procedures_public_register_card_european_threshold",
                registryFileStatus:
                    "str_procedures_public_register_card_registry_file_status",
                procedureType:
                    "str_procedures_public_register_card_procedure_type",
                concessionName:
                    "str_procedures_public_register_card_concession_name",
                concessionKind:
                    "str_procedures_public_register_card_concession_kind",
                procedure: "str_procedures_public_register_card_procedure",
                concessionSubject:
                    "str_procedures_public_register_card_concession_subject",
                concedent: "str_procedures_public_register_card_concedent",
                jointConcedent:
                    "str_procedures_public_register_card_joint_concedent",
                noData: "str_procedures_public_register_card_no_data",
            },
            relatedConcession: {
                with: "str_procedures_public_register_related_concession_with",
                without:
                    "str_procedures_public_register_related_concession_without",
            },
            filters: {
                title: "str_procedures_public_register_filters_title",
                publicationNumber:
                    "str_procedures_public_register_filters_publication_number",
                concessionName:
                    "str_procedures_public_register_filters_concession_name",
                concedentName:
                    "str_procedures_public_register_filters_concedent_name",
                concessionKind:
                    "str_procedures_public_register_filters_concession_kind",
                procedureType:
                    "str_procedures_public_register_filters_procedure_type",
                concessionSubject:
                    "str_procedures_public_register_filters_concession_subject",
                threshold: "str_procedures_public_register_filters_threshold",
                status: "str_procedures_public_register_filters_status",
                batchStatus:
                    "str_procedures_public_register_filters_batch_status",
                openedFrom:
                    "str_procedures_public_register_filters_opened_from",
                openedTo: "str_procedures_public_register_filters_opened_to",
                terminatedFrom:
                    "str_procedures_public_register_filters_terminated_from",
                terminatedTo:
                    "str_procedures_public_register_filters_terminated_to",
                finishedFrom:
                    "str_procedures_public_register_filters_finished_from",
                finishedTo:
                    "str_procedures_public_register_filters_finished_to",
                suspendedFrom:
                    "str_procedures_public_register_filters_suspended_from",
                suspendedTo:
                    "str_procedures_public_register_filters_suspended_to",
                resumedFrom:
                    "str_procedures_public_register_filters_resumed_from",
                resumedTo: "str_procedures_public_register_filters_resumed_to",
                relatedConcession:
                    "str_procedures_public_register_filters_related_concession",
                sortBy: "str_procedures_public_register_filters_sort_by",
                sortDirection:
                    "str_procedures_public_register_filters_sort_direction",
                sortAscending:
                    "str_procedures_public_register_filters_sort_ascending",
                sortDescending:
                    "str_procedures_public_register_filters_sort_descending",
                sortByPublishedAt:
                    "str_procedures_public_register_filters_sort_by_published_at",
                sortByPublicationNumber:
                    "str_procedures_public_register_filters_sort_by_publication_number",
                sortByConcessionName:
                    "str_procedures_public_register_filters_sort_by_concession_name",
                sortByStatus:
                    "str_procedures_public_register_filters_sort_by_status",
                anyPlaceholder:
                    "str_procedures_public_register_filters_any_placeholder",
                multiSelectNoResults:
                    "str_procedures_public_register_filters_multi_select_no_results",
                submit: "str_procedures_public_register_filters_submit",
                reset: "str_procedures_public_register_filters_reset",
                reversedRange:
                    "str_procedures_public_register_filters_reversed_range",
                minSearchLengthHint:
                    "str_procedures_public_register_filters_min_search_length_hint",
                minSearchLengthError:
                    "str_procedures_public_register_filters_min_search_length_error",
            },
            appliedFilters: {
                prefix: "str_procedures_public_register_applied_filters_prefix",
                publicationNumber:
                    "str_procedures_public_register_applied_filters_publication_number",
                concessionName:
                    "str_procedures_public_register_applied_filters_concession_name",
                concedentName:
                    "str_procedures_public_register_applied_filters_concedent_name",
                concessionKind:
                    "str_procedures_public_register_applied_filters_concession_kind",
                procedureType:
                    "str_procedures_public_register_applied_filters_procedure_type",
                concessionSubject:
                    "str_procedures_public_register_applied_filters_concession_subject",
                threshold:
                    "str_procedures_public_register_applied_filters_threshold",
                status: "str_procedures_public_register_applied_filters_status",
                batchStatus:
                    "str_procedures_public_register_applied_filters_batch_status",
                openedFrom:
                    "str_procedures_public_register_applied_filters_opened_from",
                openedTo:
                    "str_procedures_public_register_applied_filters_opened_to",
                terminatedFrom:
                    "str_procedures_public_register_applied_filters_terminated_from",
                terminatedTo:
                    "str_procedures_public_register_applied_filters_terminated_to",
                finishedFrom:
                    "str_procedures_public_register_applied_filters_finished_from",
                finishedTo:
                    "str_procedures_public_register_applied_filters_finished_to",
                suspendedFrom:
                    "str_procedures_public_register_applied_filters_suspended_from",
                suspendedTo:
                    "str_procedures_public_register_applied_filters_suspended_to",
                resumedFrom:
                    "str_procedures_public_register_applied_filters_resumed_from",
                resumedTo:
                    "str_procedures_public_register_applied_filters_resumed_to",
                relatedConcession:
                    "str_procedures_public_register_applied_filters_related_concession",
                removeAriaLabel:
                    "str_procedures_public_register_applied_filters_remove_aria_label",
                clearAll:
                    "str_procedures_public_register_applied_filters_clear_all",
            },
            export: {
                button: "str_procedures_public_register_export_button",
                excel: "str_procedures_public_register_export_excel",
                csv: "str_procedures_public_register_export_csv",
                fileName: "str_procedures_public_register_export_file_name",
                sheetName: "str_procedures_public_register_export_sheet_name",
                openedDateColumn:
                    "str_procedures_public_register_export_opened_date_column",
                terminatedDateColumn:
                    "str_procedures_public_register_export_terminated_date_column",
                batchOrdinalColumn:
                    "str_procedures_public_register_export_batch_ordinal_column",
                truncatedNotice:
                    "str_procedures_public_register_export_truncated_notice",
            },
        },
        publicDetail: {
            title: "str_procedures_public_detail_title",
            batch: {
                title: "str_procedures_public_detail_batch_title",
                publicationNumber:
                    "str_procedures_public_detail_batch_publication_number",
                closedOn: "str_procedures_public_detail_batch_closed_on",
                closedOnUnknown:
                    "str_procedures_public_detail_batch_closed_on_unknown",
                closingDocument:
                    "str_procedures_public_detail_batch_closing_document",
                concessionName:
                    "str_procedures_public_detail_batch_concession_name",
            },
            basicInfo: {
                title: "str_procedures_public_detail_basic_info_title",
                relatedConcession:
                    "str_procedures_public_detail_basic_info_related_concession",
                status: "str_procedures_public_detail_basic_info_status",
                europeanThreshold:
                    "str_procedures_public_detail_basic_info_european_threshold",
                concessionKind:
                    "str_procedures_public_detail_basic_info_concession_kind",
                concessionSubject:
                    "str_procedures_public_detail_basic_info_concession_subject",
                subjectDescription:
                    "str_procedures_public_detail_basic_info_subject_description",
                procedureType:
                    "str_procedures_public_detail_basic_info_procedure_type",
                concedent: "str_procedures_public_detail_basic_info_concedent",
                jointConcedent:
                    "str_procedures_public_detail_basic_info_joint_concedent",
                submissionDeadline:
                    "str_procedures_public_detail_basic_info_submission_deadline",
                estimatedValue:
                    "str_procedures_public_detail_basic_info_estimated_value",
                maxDuration:
                    "str_procedures_public_detail_basic_info_max_duration",
                maxDurationMonths:
                    "str_procedures_public_detail_basic_info_max_duration_months",
            },
            publications: {
                title: "str_procedures_public_detail_publications_title",
                empty: "str_procedures_public_detail_publications_empty",
                stateGazetteIssue:
                    "str_procedures_public_detail_publications_state_gazette_issue",
                stateGazetteIssueNumberOnly:
                    "str_procedures_public_detail_publications_state_gazette_issue_number_only",
                stateGazetteIssueNumberAndDate:
                    "str_procedures_public_detail_publications_state_gazette_issue_number_and_date",
                stateGazetteIssueDateOnly:
                    "str_procedures_public_detail_publications_state_gazette_issue_date_only",
                document: "str_procedures_public_detail_publications_document",
                publishedAt:
                    "str_procedures_public_detail_publications_published_at",
                download: "str_procedures_public_detail_publications_download",
                concessionNotice:
                    "str_procedures_public_detail_publications_concession_notice",
                repeatProcedureNotice:
                    "str_procedures_public_detail_publications_repeat_procedure_notice",
                corrigendum:
                    "str_procedures_public_detail_publications_corrigendum",
                downloadConsolidatedVersion:
                    "str_procedures_public_detail_publications_download_consolidated_version",
            },
            signedDecisions: {
                title: "str_procedures_public_detail_signed_decisions_title",
                kind: "str_procedures_public_detail_signed_decisions_kind",
                number: "str_procedures_public_detail_signed_decisions_number",
                date: "str_procedures_public_detail_signed_decisions_date",
                download:
                    "str_procedures_public_detail_signed_decisions_download",
                empty: "str_procedures_public_detail_signed_decisions_empty",
                openingDecision:
                    "str_procedures_public_detail_signed_decisions_opening",
                amendmentDecision:
                    "str_procedures_public_detail_signed_decisions_amendment",
                concessionaireSelectionDecision:
                    "str_procedures_public_detail_signed_decisions_concessionaire_selection",
                secondRankConcessionaireSelectionDecision:
                    "str_procedures_public_detail_signed_decisions_second_rank_concessionaire_selection",
                terminationDecision:
                    "str_procedures_public_detail_signed_decisions_termination",
                terminationAndRepeatDecision:
                    "str_procedures_public_detail_signed_decisions_termination_and_repeat",
                terminationAndNewProcedureDecision:
                    "str_procedures_public_detail_signed_decisions_termination_and_new_procedure",
            },
            documents: {
                title: "str_procedures_public_detail_documents_title",
                empty: "str_procedures_public_detail_documents_empty",
                download: "str_procedures_public_detail_documents_download",
                publishedAt:
                    "str_procedures_public_detail_documents_published_at",
                versions: {
                    viewAll:
                        "str_procedures_public_detail_documents_versions_view_all",
                    title: "str_procedures_public_detail_documents_versions_title",
                    current:
                        "str_procedures_public_detail_documents_versions_current",
                    previous:
                        "str_procedures_public_detail_documents_versions_previous",
                },
            },
            complaints: {
                title: "str_procedures_public_detail_complaints_title",
                download: "str_procedures_public_detail_complaints_download",
                decision: "str_procedures_public_detail_complaints_decision",
                ruling: "str_procedures_public_detail_complaints_ruling",
            },
        },
        detail: {
            // Document title for a procedure that has no publication number
            // yet, so a draft's page is still named rather than blank.
            title: "str_procedures_detail_title",
            nav: {
                label: "str_procedures_detail_nav_label",
                basic: "str_procedures_detail_nav_basic",
                publicationForm: "str_procedures_detail_nav_publication_form",
                decisions: "str_procedures_detail_nav_decisions",
                openingDecision: "str_procedures_detail_nav_opening_decision",
                repeatOpeningDecision:
                    "str_procedures_detail_nav_repeat_opening_decision",
                amendmentDecisionNumbered:
                    "str_procedures_detail_nav_amendment_decision_numbered",
                amendmentDecision:
                    "str_procedures_detail_nav_amendment_decision",
                terminationDecision:
                    "str_procedures_detail_nav_termination_decision",
                concessionaireSelectionDecision:
                    "str_procedures_detail_nav_concessionaire_selection_decision",
                secondRankConcessionaireSelectionDecision:
                    "str_procedures_detail_nav_second_rank_concessionaire_selection_decision",
                documents: "str_procedures_detail_nav_documents",
                complaints: "str_procedures_detail_nav_complaints",
                publication: "str_procedures_detail_nav_publication",
                management: "str_procedures_detail_nav_management",
                procedure: "str_procedures_detail_nav_procedure",
                batch: "str_procedures_detail_nav_batch",
            },
            comingSoon: "str_procedures_detail_coming_soon",
            steps: {
                publicationFormTitle:
                    "str_procedures_detail_steps_publication_form_title",
                openingDecisionTitle:
                    "str_procedures_detail_steps_opening_decision_title",
                repeatOpeningDecisionTitle:
                    "str_procedures_detail_steps_repeat_opening_decision_title",
                amendmentDecisionTitle:
                    "str_procedures_detail_steps_amendment_decision_title",
                decisionsTitle: "str_procedures_detail_steps_decisions_title",
                terminationDecisionTitle:
                    "str_procedures_detail_steps_termination_decision_title",
                concessionaireSelectionDecisionTitle:
                    "str_procedures_detail_steps_concessionaire_selection_decision_title",
                secondRankConcessionaireSelectionDecisionTitle:
                    "str_procedures_detail_steps_second_rank_concessionaire_selection_decision_title",
                documentsTitle: "str_procedures_detail_steps_documents_title",
                complaintsTitle: "str_procedures_detail_steps_complaints_title",
                publicationTitle:
                    "str_procedures_detail_steps_publication_title",
                managementTitle: "str_procedures_detail_steps_management_title",
                batchTitle: "str_procedures_detail_steps_batch_title",
            },
        },
        management: {
            intro: {
                stage: "str_procedures_management_intro_stage",
                deadlineAhead: "str_procedures_management_intro_deadline_ahead",
                deadlinePassed:
                    "str_procedures_management_intro_deadline_passed",
                suspendedReturnsTo:
                    "str_procedures_management_intro_suspended_returns_to",
                final: "str_procedures_management_intro_final",
            },
            complete: {
                title: "str_procedures_management_complete_title",
                missing: "str_procedures_management_complete_missing",
                unsigned: "str_procedures_management_complete_unsigned",
                signed: "str_procedures_management_complete_signed",
                secondPlaceHint:
                    "str_procedures_management_complete_second_place_hint",
            },
            terminate: {
                title: "str_procedures_management_terminate_title",
                missing: "str_procedures_management_terminate_missing",
                unsigned: "str_procedures_management_terminate_unsigned",
                signed: "str_procedures_management_terminate_signed",
            },
            secondPlaceSelection: {
                title: "str_procedures_management_second_place_selection_title",
                description:
                    "str_procedures_management_second_place_selection_description",
            },
            amendment: {
                title: "str_procedures_management_amendment_title",
                none: "str_procedures_management_amendment_none",
                draft: "str_procedures_management_amendment_draft",
                open: "str_procedures_management_amendment_open",
            },
            suspend: {
                title: "str_procedures_management_suspend_title",
                description: "str_procedures_management_suspend_description",
                trigger: "str_procedures_management_suspend_trigger",
                submitting: "str_procedures_management_suspend_submitting",
                confirmDescription:
                    "str_procedures_management_suspend_confirm_description",
                suspended: "str_procedures_management_suspend_suspended",
            },
            resume: {
                title: "str_procedures_management_resume_title",
                description: "str_procedures_management_resume_description",
                trigger: "str_procedures_management_resume_trigger",
                submitting: "str_procedures_management_resume_submitting",
                confirm: {
                    none: "str_procedures_management_resume_confirm_none",
                    draft: "str_procedures_management_resume_confirm_draft",
                    pendingPublication:
                        "str_procedures_management_resume_confirm_pending_publication",
                },
                resumed: {
                    created: "str_procedures_management_resume_resumed_created",
                    reused: "str_procedures_management_resume_resumed_reused",
                    pendingPublication:
                        "str_procedures_management_resume_resumed_pending_publication",
                },
            },
            finalDocuments: "str_procedures_management_final_documents",
            finalLiveComplaint:
                "str_procedures_management_final_live_complaint",
            goToDecisions: "str_procedures_management_go_to_decisions",
            goToComplaints: "str_procedures_management_go_to_complaints",
            goToDocuments: "str_procedures_management_go_to_documents",
            openDecision: "str_procedures_management_open_decision",
            pointerComplete: "str_procedures_management_pointer_complete",
            pointerTerminate: "str_procedures_management_pointer_terminate",
            pointerLink: "str_procedures_management_pointer_link",
        },
        batch: {
            statuses: {
                open: "str_procedures_batch_statuses_open",
                closed: "str_procedures_batch_statuses_closed",
            },
            closedOn: "str_procedures_batch_closed_on",
            closedOnUnknown: "str_procedures_batch_closed_on_unknown",
            closedNoticeTitle: "str_procedures_batch_closed_notice_title",
            closedNoticeDescription:
                "str_procedures_batch_closed_notice_description",
            notClosableHint: "str_procedures_batch_not_closable_hint",
            closingDocumentDownload:
                "str_procedures_batch_closing_document_download",
            closeButton: "str_procedures_batch_close_button",
            closeConfirmTitle: "str_procedures_batch_close_confirm_title",
            closeConfirmDescription:
                "str_procedures_batch_close_confirm_description",
            closed: "str_procedures_batch_closed",
            closingTab: "str_procedures_batch_closing_tab",
            proceduresTitle: "str_procedures_batch_procedures_title",
            proceduresName: "str_procedures_batch_procedures_name",
            proceduresStatus: "str_procedures_batch_procedures_status",
            proceduresFootnote: "str_procedures_batch_procedures_footnote",
            proceduresOrdinal: "str_procedures_batch_procedures_ordinal",
            proceduresCreatedAt: "str_procedures_batch_procedures_created_at",
            proceduresPublishedAt:
                "str_procedures_batch_procedures_published_at",
            proceduresNotPublished:
                "str_procedures_batch_procedures_not_published",
            timeline: {
                originalBadge: "str_procedures_batch_timeline_original_badge",
                repeatBadge: "str_procedures_batch_timeline_repeat_badge",
                original: "str_procedures_batch_timeline_original",
                repeat: "str_procedures_batch_timeline_repeat",
                title: "str_procedures_batch_timeline_title",
                createdAt: "str_procedures_batch_timeline_created_at",
                publishedAt: "str_procedures_batch_timeline_published_at",
                notPublished: "str_procedures_batch_timeline_not_published",
                triggerLabel: "str_procedures_batch_timeline_trigger_label",
            },
            closingReport: {
                title: "str_procedures_batch_closing_report_title",
                intro: "str_procedures_batch_closing_report_intro",
                readOnlyHint:
                    "str_procedures_batch_closing_report_read_only_hint",
                openLatestProcedure:
                    "str_procedures_batch_closing_report_open_latest_procedure",
                saved: "str_procedures_batch_closing_report_saved",
                exportPdf: "str_procedures_batch_closing_report_export_pdf",
                exportFailed:
                    "str_procedures_batch_closing_report_export_failed",
                sections: {
                    procedure:
                        "str_procedures_batch_closing_report_sections_procedure",
                    deadlines:
                        "str_procedures_batch_closing_report_sections_deadlines",
                    awardCriteria:
                        "str_procedures_batch_closing_report_sections_award_criteria",
                    participants:
                        "str_procedures_batch_closing_report_sections_participants",
                    rankedParticipants:
                        "str_procedures_batch_closing_report_sections_ranked_participants",
                    appeals:
                        "str_procedures_batch_closing_report_sections_appeals",
                    results:
                        "str_procedures_batch_closing_report_sections_results",
                    resultsConcessionaire:
                        "str_procedures_batch_closing_report_sections_results_concessionaire",
                    resultsTerm:
                        "str_procedures_batch_closing_report_sections_results_term",
                    additionalInformation:
                        "str_procedures_batch_closing_report_sections_additional_information",
                },
                fields: {
                    applicationsAndOffersDeadline:
                        "str_procedures_batch_closing_report_fields_applications_and_offers_deadline",
                    applicationsDeadline:
                        "str_procedures_batch_closing_report_fields_applications_deadline",
                    preliminaryOffersDeadline:
                        "str_procedures_batch_closing_report_fields_preliminary_offers_deadline",
                    applicationsAndPreliminaryOffersDeadline:
                        "str_procedures_batch_closing_report_fields_applications_and_preliminary_offers_deadline",
                    finalOffersDeadline:
                        "str_procedures_batch_closing_report_fields_final_offers_deadline",
                    otherProcedureDeadlines:
                        "str_procedures_batch_closing_report_fields_other_procedure_deadlines",
                    concessionPaymentCriterion:
                        "str_procedures_batch_closing_report_fields_concession_payment_criterion",
                    concessionDurationCriterion:
                        "str_procedures_batch_closing_report_fields_concession_duration_criterion",
                    otherAwardCriteria:
                        "str_procedures_batch_closing_report_fields_other_award_criteria",
                    otherAwardCriterion:
                        "str_procedures_batch_closing_report_fields_other_award_criterion",
                    addAwardCriterion:
                        "str_procedures_batch_closing_report_fields_add_award_criterion",
                    removeAwardCriterion:
                        "str_procedures_batch_closing_report_fields_remove_award_criterion",
                    applicationsAndOffersCount:
                        "str_procedures_batch_closing_report_fields_applications_and_offers_count",
                    smeParticipantsCount:
                        "str_procedures_batch_closing_report_fields_sme_participants_count",
                    excludedArt99Count:
                        "str_procedures_batch_closing_report_fields_excluded_art99_count",
                    notEvaluatedArt102Count:
                        "str_procedures_batch_closing_report_fields_not_evaluated_art102_count",
                    applicantsCount:
                        "str_procedures_batch_closing_report_fields_applicants_count",
                    excludedArt106Count:
                        "str_procedures_batch_closing_report_fields_excluded_art106_count",
                    preliminaryOffersCount:
                        "str_procedures_batch_closing_report_fields_preliminary_offers_count",
                    excludedArt109Count:
                        "str_procedures_batch_closing_report_fields_excluded_art109_count",
                    applicationsAndPreliminaryOffersCount:
                        "str_procedures_batch_closing_report_fields_applications_and_preliminary_offers_count",
                    excludedArt112Count:
                        "str_procedures_batch_closing_report_fields_excluded_art112_count",
                    finalOffersCount:
                        "str_procedures_batch_closing_report_fields_final_offers_count",
                    excludedParticipantsCount:
                        "str_procedures_batch_closing_report_fields_excluded_participants_count",
                    rankedParticipantsHint:
                        "str_procedures_batch_closing_report_fields_ranked_participants_hint",
                    rankedParticipant:
                        "str_procedures_batch_closing_report_fields_ranked_participant",
                    addRankedParticipant:
                        "str_procedures_batch_closing_report_fields_add_ranked_participant",
                    removeRankedParticipant:
                        "str_procedures_batch_closing_report_fields_remove_ranked_participant",
                    participantName:
                        "str_procedures_batch_closing_report_fields_participant_name",
                    participantRegistrationData:
                        "str_procedures_batch_closing_report_fields_participant_registration_data",
                    participantNationality:
                        "str_procedures_batch_closing_report_fields_participant_nationality",
                    participationForm:
                        "str_procedures_batch_closing_report_fields_participation_form",
                    participationForms: {
                        independent:
                            "str_procedures_batch_closing_report_fields_participation_forms_independent",
                        association:
                            "str_procedures_batch_closing_report_fields_participation_forms_association",
                    },
                    hasAppeals:
                        "str_procedures_batch_closing_report_fields_has_appeals",
                    awardDecisionPreliminaryExecution:
                        "str_procedures_batch_closing_report_fields_award_decision_preliminary_execution",
                    preliminaryExecutionOptions: {
                        allowed:
                            "str_procedures_batch_closing_report_fields_preliminary_execution_options_allowed",
                        notAllowed:
                            "str_procedures_batch_closing_report_fields_preliminary_execution_options_not_allowed",
                        notRequested:
                            "str_procedures_batch_closing_report_fields_preliminary_execution_options_not_requested",
                    },
                    wasSuspended:
                        "str_procedures_batch_closing_report_fields_was_suspended",
                    suspensionGrounds:
                        "str_procedures_batch_closing_report_fields_suspension_grounds",
                    suspensionGroundsHint:
                        "str_procedures_batch_closing_report_fields_suspension_grounds_hint",
                    suspensionGround:
                        "str_procedures_batch_closing_report_fields_suspension_ground",
                    addSuspension:
                        "str_procedures_batch_closing_report_fields_add_suspension",
                    removeSuspension:
                        "str_procedures_batch_closing_report_fields_remove_suspension",
                    terminationDecisionPreliminaryExecution:
                        "str_procedures_batch_closing_report_fields_termination_decision_preliminary_execution",
                    concessionaireDetailsHint:
                        "str_procedures_batch_closing_report_fields_concessionaire_details_hint",
                    concessionaireName:
                        "str_procedures_batch_closing_report_fields_concessionaire_name",
                    concessionaireEik:
                        "str_procedures_batch_closing_report_fields_concessionaire_eik",
                    concessionaireOtherRegistration:
                        "str_procedures_batch_closing_report_fields_concessionaire_other_registration",
                    concessionaireNationality:
                        "str_procedures_batch_closing_report_fields_concessionaire_nationality",
                    concessionaireParticipationForm:
                        "str_procedures_batch_closing_report_fields_concessionaire_participation_form",
                    concessionaireIsSme:
                        "str_procedures_batch_closing_report_fields_concessionaire_is_sme",
                    concessionDurationMonths:
                        "str_procedures_batch_closing_report_fields_concession_duration_months",
                    hasTermExtensions:
                        "str_procedures_batch_closing_report_fields_has_term_extensions",
                    termExtensionMonths:
                        "str_procedures_batch_closing_report_fields_term_extension_months",
                    additionalInformation:
                        "str_procedures_batch_closing_report_fields_additional_information",
                },
                appeals: {
                    openingDecision:
                        "str_procedures_batch_closing_report_appeals_opening_decision",
                    awardDecision:
                        "str_procedures_batch_closing_report_appeals_award_decision",
                    otherAction:
                        "str_procedures_batch_closing_report_appeals_other_action",
                    commissionDecision:
                        "str_procedures_batch_closing_report_appeals_commission_decision",
                    cpcStatus:
                        "str_procedures_batch_closing_report_appeals_cpc_status",
                    cpcStatusQuestions: {
                        openingDecision:
                            "str_procedures_batch_closing_report_appeals_cpc_status_questions_opening_decision",
                        awardDecision:
                            "str_procedures_batch_closing_report_appeals_cpc_status_questions_award_decision",
                    },
                    cpcStatuses: {
                        appealed:
                            "str_procedures_batch_closing_report_appeals_cpc_statuses_appealed",
                        appealedWithoutProceedings: {
                            openingDecision:
                                "str_procedures_batch_closing_report_appeals_cpc_statuses_appealed_without_proceedings_opening_decision",
                            awardDecision:
                                "str_procedures_batch_closing_report_appeals_cpc_statuses_appealed_without_proceedings_award_decision",
                            otherAction:
                                "str_procedures_batch_closing_report_appeals_cpc_statuses_appealed_without_proceedings_other_action",
                            commissionDecision:
                                "str_procedures_batch_closing_report_appeals_cpc_statuses_appealed_without_proceedings_commission_decision",
                        },
                        notAppealed:
                            "str_procedures_batch_closing_report_appeals_cpc_statuses_not_appealed",
                    },
                    cpcCaseNumber:
                        "str_procedures_batch_closing_report_appeals_cpc_case_number",
                    actType:
                        "str_procedures_batch_closing_report_appeals_act_type",
                    actTypes: {
                        decision:
                            "str_procedures_batch_closing_report_appeals_act_types_decision",
                        ruling: "str_procedures_batch_closing_report_appeals_act_types_ruling",
                        order: "str_procedures_batch_closing_report_appeals_act_types_order",
                    },
                    actNumber:
                        "str_procedures_batch_closing_report_appeals_act_number",
                    actDate:
                        "str_procedures_batch_closing_report_appeals_act_date",
                    orderNumber:
                        "str_procedures_batch_closing_report_appeals_order_number",
                    orderDate:
                        "str_procedures_batch_closing_report_appeals_order_date",
                    cpcResult:
                        "str_procedures_batch_closing_report_appeals_cpc_result",
                    cpcResults: {
                        complaintRejected:
                            "str_procedures_batch_closing_report_appeals_cpc_results_complaint_rejected",
                        openingDecisionCancelled:
                            "str_procedures_batch_closing_report_appeals_cpc_results_opening_decision_cancelled",
                        decisionCancelled:
                            "str_procedures_batch_closing_report_appeals_cpc_results_decision_cancelled",
                        actionCancelled:
                            "str_procedures_batch_closing_report_appeals_cpc_results_action_cancelled",
                        unlawfulWithoutCancellation:
                            "str_procedures_batch_closing_report_appeals_cpc_results_unlawful_without_cancellation",
                        openingDecisionVoid:
                            "str_procedures_batch_closing_report_appeals_cpc_results_opening_decision_void",
                        decisionVoid:
                            "str_procedures_batch_closing_report_appeals_cpc_results_decision_void",
                        proceedingsTerminated:
                            "str_procedures_batch_closing_report_appeals_cpc_results_proceedings_terminated",
                    },
                    sacAppealed:
                        "str_procedures_batch_closing_report_appeals_sac_appealed",
                    sacCaseNumber:
                        "str_procedures_batch_closing_report_appeals_sac_case_number",
                    sacResult:
                        "str_procedures_batch_closing_report_appeals_sac_result",
                    sacResults: {
                        actCancelled:
                            "str_procedures_batch_closing_report_appeals_sac_results_act_cancelled",
                        actUpheld:
                            "str_procedures_batch_closing_report_appeals_sac_results_act_upheld",
                        complaintNotExamined:
                            "str_procedures_batch_closing_report_appeals_sac_results_complaint_not_examined",
                    },
                },
            },
            closingReminderEmail: {
                subject: "str_procedures_batch_closing_reminder_email_subject",
                title: "str_procedures_batch_closing_reminder_email_title",
                intro: "str_procedures_batch_closing_reminder_email_intro",
                batchLabel:
                    "str_procedures_batch_closing_reminder_email_batch_label",
                viewBatchLabel:
                    "str_procedures_batch_closing_reminder_email_view_batch_label",
                footer: "str_procedures_batch_closing_reminder_email_footer",
            },
        },
        complaints: {
            intro: "str_procedures_complaints_intro",
            detailTitle: "str_procedures_complaints_detail_title",
            statusLabel: "str_procedures_complaints_status_label",
            backToList: "str_procedures_complaints_back_to_list",
            statuses: {
                draft: "str_procedures_complaints_statuses_draft",
                filled: "str_procedures_complaints_statuses_filled",
                published: "str_procedures_complaints_statuses_published",
            },
            list: {
                regNumber: "str_procedures_complaints_list_reg_number",
                submitDate: "str_procedures_complaints_list_submit_date",
                receiptDate: "str_procedures_complaints_list_receipt_date",
                reviewBody: "str_procedures_complaints_list_review_body",
                status: "str_procedures_complaints_list_status",
                latestDecision:
                    "str_procedures_complaints_list_latest_decision",
                latestDecisionSummary:
                    "str_procedures_complaints_list_latest_decision_summary",
                actions: "str_procedures_complaints_list_actions",
                open: "str_procedures_complaints_list_open",
                empty: "str_procedures_complaints_list_empty",
                notFilledYet: "str_procedures_complaints_list_not_filled_yet",
            },
            create: {
                trigger: "str_procedures_complaints_create_trigger",
                title: "str_procedures_complaints_create_title",
                description: "str_procedures_complaints_create_description",
                submit: "str_procedures_complaints_create_submit",
                submitting: "str_procedures_complaints_create_submitting",
                created: "str_procedures_complaints_create_created",
                unavailableHint:
                    "str_procedures_complaints_create_unavailable_hint",
            },
            delete: {
                trigger: "str_procedures_complaints_delete_trigger",
                title: "str_procedures_complaints_delete_title",
                description: "str_procedures_complaints_delete_description",
                confirm: "str_procedures_complaints_delete_confirm",
                deleting: "str_procedures_complaints_delete_deleting",
                deleted: "str_procedures_complaints_delete_deleted",
            },
            publish: {
                trigger: "str_procedures_complaints_publish_trigger",
                title: "str_procedures_complaints_publish_title",
                description: "str_procedures_complaints_publish_description",
                confirm: "str_procedures_complaints_publish_confirm",
                submitting: "str_procedures_complaints_publish_submitting",
                published: "str_procedures_complaints_publish_published",
            },
            tabs: {
                data: "str_procedures_complaints_tabs_data",
                decisions: "str_procedures_complaints_tabs_decisions",
            },
            sections: {
                complainant: "str_procedures_complaints_sections_complainant",
                complaintData:
                    "str_procedures_complaints_sections_complaint_data",
                documents: "str_procedures_complaints_sections_documents",
            },
            fields: {
                complainantType:
                    "str_procedures_complaints_fields_complainant_type",
                complainantName:
                    "str_procedures_complaints_fields_complainant_name",
                complainantRepresentative:
                    "str_procedures_complaints_fields_complainant_representative",
                isParticipant:
                    "str_procedures_complaints_fields_is_participant",
                complaintRegNumber: {
                    cpc: "str_procedures_complaints_fields_complaint_reg_number_cpc",
                    sac: "str_procedures_complaints_fields_complaint_reg_number_sac",
                },
                complaintSubmitDate: {
                    cpc: "str_procedures_complaints_fields_complaint_submit_date_cpc",
                    sac: "str_procedures_complaints_fields_complaint_submit_date_sac",
                },
                complaintReceiptDate:
                    "str_procedures_complaints_fields_complaint_receipt_date",
                reviewBody: "str_procedures_complaints_fields_review_body",
                complaintSubject:
                    "str_procedures_complaints_fields_complaint_subject",
                complaintDocument:
                    "str_procedures_complaints_fields_complaint_document",
                complaintDocumentPublicNotice:
                    "str_procedures_complaints_fields_complaint_document_public_notice",
                additionalDocuments:
                    "str_procedures_complaints_fields_additional_documents",
            },
            additionalDocuments: {
                add: "str_procedures_complaints_additional_documents_add",
                remove: "str_procedures_complaints_additional_documents_remove",
                limitReached:
                    "str_procedures_complaints_additional_documents_limit_reached",
            },
            hints: {
                complainantNameNaturalPerson:
                    "str_procedures_complaints_hints_complainant_name_natural_person",
                complainantNameLegalEntity:
                    "str_procedures_complaints_hints_complainant_name_legal_entity",
                complaintRegNumber: {
                    cpc: "str_procedures_complaints_hints_complaint_reg_number_cpc",
                    sac: "str_procedures_complaints_hints_complaint_reg_number_sac",
                },
                documents: "str_procedures_complaints_hints_documents",
                allOrNothing: "str_procedures_complaints_hints_all_or_nothing",
            },
            complainantTypes: {
                naturalPerson:
                    "str_procedures_complaints_complainant_types_natural_person",
                legalEntity:
                    "str_procedures_complaints_complainant_types_legal_entity",
            },
            reviewBodies: {
                cpc: "str_procedures_complaints_review_bodies_cpc",
                sac: "str_procedures_complaints_review_bodies_sac",
            },
            subjects: {
                openingDecision:
                    "str_procedures_complaints_subjects_opening_decision",
                repeatOpeningDecision:
                    "str_procedures_complaints_subjects_repeat_opening_decision",
                concessionaireSelectionDecision:
                    "str_procedures_complaints_subjects_concessionaire_selection_decision",
                secondRankConcessionaireSelectionDecision:
                    "str_procedures_complaints_subjects_second_rank_concessionaire_selection_decision",
                terminationDecision:
                    "str_procedures_complaints_subjects_termination_decision",
                terminationWithNewProcedureDecision:
                    "str_procedures_complaints_subjects_termination_with_new_procedure_decision",
                terminationWithRepeatProcedureDecision:
                    "str_procedures_complaints_subjects_termination_with_repeat_procedure_decision",
                commissionExclusionDecision:
                    "str_procedures_complaints_subjects_commission_exclusion_decision",
                otherConcedentDecision:
                    "str_procedures_complaints_subjects_other_concedent_decision",
                action: "str_procedures_complaints_subjects_action",
                inaction: "str_procedures_complaints_subjects_inaction",
                cpcDecisionOnMerits:
                    "str_procedures_complaints_subjects_cpc_decision_on_merits",
                cpcRuling: "str_procedures_complaints_subjects_cpc_ruling",
            },
            participant: {
                yes: "str_procedures_complaints_participant_yes",
                no: "str_procedures_complaints_participant_no",
            },
            save: "str_procedures_complaints_save",
            saving: "str_procedures_complaints_saving",
            saved: "str_procedures_complaints_saved",
            download: {
                complaint: "str_procedures_complaints_download_complaint",
                additional: "str_procedures_complaints_download_additional",
                decision: "str_procedures_complaints_download_decision",
                ruling: "str_procedures_complaints_download_ruling",
            },
            decisions: {
                lockedHint: "str_procedures_complaints_decisions_locked_hint",
                empty: "str_procedures_complaints_decisions_empty",
                cancel: "str_procedures_complaints_decisions_cancel",
                save: "str_procedures_complaints_decisions_save",
                saving: "str_procedures_complaints_decisions_saving",
                types: {
                    decision:
                        "str_procedures_complaints_decisions_types_decision",
                    ruling: "str_procedures_complaints_decisions_types_ruling",
                },
                decision: {
                    title: "str_procedures_complaints_decisions_decision_title",
                    add: "str_procedures_complaints_decisions_decision_add",
                    saved: "str_procedures_complaints_decisions_decision_saved",
                    confirm: {
                        title: "str_procedures_complaints_decisions_decision_confirm_title",
                        description:
                            "str_procedures_complaints_decisions_decision_confirm_description",
                    },
                    fields: {
                        reviewBody:
                            "str_procedures_complaints_decisions_decision_fields_review_body",
                        number: "str_procedures_complaints_decisions_decision_fields_number",
                        date: "str_procedures_complaints_decisions_decision_fields_date",
                        document:
                            "str_procedures_complaints_decisions_decision_fields_document",
                    },
                },
                ruling: {
                    title: "str_procedures_complaints_decisions_ruling_title",
                    add: "str_procedures_complaints_decisions_ruling_add",
                    saved: "str_procedures_complaints_decisions_ruling_saved",
                    confirm: {
                        title: "str_procedures_complaints_decisions_ruling_confirm_title",
                        description:
                            "str_procedures_complaints_decisions_ruling_confirm_description",
                    },
                    fields: {
                        reviewBody:
                            "str_procedures_complaints_decisions_ruling_fields_review_body",
                        number: "str_procedures_complaints_decisions_ruling_fields_number",
                        date: "str_procedures_complaints_decisions_ruling_fields_date",
                        document:
                            "str_procedures_complaints_decisions_ruling_fields_document",
                    },
                },
            },
        },
        documents: {
            types: {
                concessionDocumentation:
                    "str_procedures_documents_types_concession_documentation",
                documentationAnnexes:
                    "str_procedures_documents_types_documentation_annexes",
                amendedDocumentation:
                    "str_procedures_documents_types_amended_documentation",
                amendedDocumentationAnnexes:
                    "str_procedures_documents_types_amended_documentation_annexes",
                concessionJustification:
                    "str_procedures_documents_types_concession_justification",
                clarificationsAndInfo:
                    "str_procedures_documents_types_clarifications_and_info",
                submittedComplaints:
                    "str_procedures_documents_types_submitted_complaints",
                complaintDecisions:
                    "str_procedures_documents_types_complaint_decisions",
                procedureReport:
                    "str_procedures_documents_types_procedure_report",
                other: "str_procedures_documents_types_other",
            },
            intro: "str_procedures_documents_intro",
            actions: "str_procedures_documents_actions",
            requiredMissing: "str_procedures_documents_required_missing",
            versionCount: "str_procedures_documents_version_count",
            visibility: {
                private: "str_procedures_documents_visibility_private",
            },
            upload: {
                trigger: "str_procedures_documents_upload_trigger",
                title: "str_procedures_documents_upload_title",
                description: "str_procedures_documents_upload_description",
                type: "str_procedures_documents_upload_type",
                typePlaceholder:
                    "str_procedures_documents_upload_type_placeholder",
                documentDescription:
                    "str_procedures_documents_upload_document_description",
                file: "str_procedures_documents_upload_file",
                submit: "str_procedures_documents_upload_submit",
                submitting: "str_procedures_documents_upload_submitting",
                created: "str_procedures_documents_upload_created",
                noTypesAvailable:
                    "str_procedures_documents_upload_no_types_available",
            },
            newVersion: {
                trigger: "str_procedures_documents_new_version_trigger",
                title: "str_procedures_documents_new_version_title",
                description: "str_procedures_documents_new_version_description",
                submit: "str_procedures_documents_new_version_submit",
                added: "str_procedures_documents_new_version_added",
            },
            editDescription: {
                trigger: "str_procedures_documents_edit_description_trigger",
                title: "str_procedures_documents_edit_description_title",
                submit: "str_procedures_documents_edit_description_submit",
                updated: "str_procedures_documents_edit_description_updated",
            },
            versions: {
                trigger: "str_procedures_documents_versions_trigger",
                title: "str_procedures_documents_versions_title",
                active: "str_procedures_documents_versions_active",
                archived: "str_procedures_documents_versions_archived",
                uploadedAt: "str_procedures_documents_versions_uploaded_at",
            },
            download: {
                trigger: "str_procedures_documents_download_trigger",
            },
            delete: {
                trigger: "str_procedures_documents_delete_trigger",
                confirmTitle: "str_procedures_documents_delete_confirm_title",
                confirmDescription:
                    "str_procedures_documents_delete_confirm_description",
                deleted: "str_procedures_documents_delete_deleted",
            },
        },
        decision: {
            saved: "str_procedures_decision_saved",
            dataReset: {
                confirmTitle:
                    "str_procedures_decision_data_reset_confirm_title",
                confirm: "str_procedures_decision_data_reset_confirm",
                approvalConfirmDescription:
                    "str_procedures_decision_data_reset_approval_confirm_description",
                signatureConfirmDescription:
                    "str_procedures_decision_data_reset_signature_confirm_description",
                approvalRegenerateNotice:
                    "str_procedures_decision_data_reset_approval_regenerate_notice",
                signatureRegenerateNotice:
                    "str_procedures_decision_data_reset_signature_regenerate_notice",
            },
            tabs: {
                initialData: "str_procedures_decision_tabs_initial_data",
                amendmentData: "str_procedures_decision_tabs_amendment_data",
                versions: "str_procedures_decision_tabs_versions",
                amendmentDocuments:
                    "str_procedures_decision_tabs_amendment_documents",
            },
            statuses: {
                draft: "str_procedures_decision_statuses_draft",
                readyForApproval:
                    "str_procedures_decision_statuses_ready_for_approval",
                sentForApproval:
                    "str_procedures_decision_statuses_sent_for_approval",
                approved: "str_procedures_decision_statuses_approved",
                readyForSign: "str_procedures_decision_statuses_ready_for_sign",
                signed: "str_procedures_decision_statuses_signed",
            },
            amendmentStatuses: {
                draft: "str_procedures_decision_amendment_statuses_draft",
                readyForDownload:
                    "str_procedures_decision_amendment_statuses_ready_for_download",
                readyForSign:
                    "str_procedures_decision_amendment_statuses_ready_for_sign",
                signed: "str_procedures_decision_amendment_statuses_signed",
            },
            list: {
                openingDecision: "str_procedures_decision_list_opening",
                repeatOpeningDecision:
                    "str_procedures_decision_list_repeat_opening",
                migratedDecisionsInDocuments:
                    "str_procedures_decision_list_migrated_decisions_in_documents",
                amendmentDecision: "str_procedures_decision_list_amendment",
                amendmentDecisionNumbered:
                    "str_procedures_decision_list_amendment_numbered",
                concessionaireSelectionDecision:
                    "str_procedures_decision_list_concessionaire_selection",
                secondRankConcessionaireSelectionDecision:
                    "str_procedures_decision_list_second_rank_concessionaire_selection",
                terminationDecision: "str_procedures_decision_list_termination",
                beingPrepared: "str_procedures_decision_list_being_prepared",
                open: "str_procedures_decision_list_open",
                actions: "str_procedures_decision_list_actions",
                decisionNumber: "str_procedures_decision_list_decision_number",
                detailSeparator:
                    "str_procedures_decision_list_detail_separator",
            },
            save: "str_procedures_decision_save",
            initialData: {
                legalBasisTitle:
                    "str_procedures_decision_initial_data_legal_basis_title",
                additionalLegalBasisHint:
                    "str_procedures_decision_initial_data_additional_legal_basis_hint",
                appealText: "str_procedures_decision_initial_data_appeal_text",
                announcementType:
                    "str_procedures_decision_initial_data_announcement_type",
                announcementTypePlaceholder:
                    "str_procedures_decision_initial_data_announcement_type_placeholder",
                announcementTypes: {
                    concessionNotice:
                        "str_procedures_decision_initial_data_announcement_types_concession_notice",
                    priorInformation:
                        "str_procedures_decision_initial_data_announcement_types_prior_information",
                    national:
                        "str_procedures_decision_initial_data_announcement_types_national",
                },
                additionalLegalBasis:
                    "str_procedures_decision_initial_data_additional_legal_basis",
                hasEntryConditions:
                    "str_procedures_decision_initial_data_has_entry_conditions",
                entryConditions:
                    "str_procedures_decision_initial_data_entry_conditions",
                conditionText:
                    "str_procedures_decision_initial_data_condition_text",
                term: "str_procedures_decision_initial_data_term",
                addEntryCondition:
                    "str_procedures_decision_initial_data_add_entry_condition",
                removeEntryCondition:
                    "str_procedures_decision_initial_data_remove_entry_condition",
                operativeClauses:
                    "str_procedures_decision_initial_data_operative_clauses",
                operativeClause:
                    "str_procedures_decision_initial_data_operative_clause",
                addOperativeClause:
                    "str_procedures_decision_initial_data_add_operative_clause",
                removeOperativeClause:
                    "str_procedures_decision_initial_data_remove_operative_clause",
            },
            amendmentData: {
                legalBasisCorrection:
                    "str_procedures_decision_amendment_data_legal_basis_correction",
                legalBasisCorrections: {
                    art79_4_5:
                        "str_procedures_decision_amendment_data_legal_basis_corrections_art79_4_5",
                    art81_2:
                        "str_procedures_decision_amendment_data_legal_basis_corrections_art81_2",
                    art94_2_3:
                        "str_procedures_decision_amendment_data_legal_basis_corrections_art94_2_3",
                },
                factualCircumstances:
                    "str_procedures_decision_amendment_data_factual_circumstances",
                hasDocumentationChanges:
                    "str_procedures_decision_amendment_data_has_documentation_changes",
                documentationChangesInstruction:
                    "str_procedures_decision_amendment_data_documentation_changes_instruction",
                documentationChanges:
                    "str_procedures_decision_amendment_data_documentation_changes",
                documentationChangeFields: {
                    documentSectionReference:
                        "str_procedures_decision_amendment_data_documentation_change_fields_document_section_reference",
                    oldText:
                        "str_procedures_decision_amendment_data_documentation_change_fields_old_text",
                    newText:
                        "str_procedures_decision_amendment_data_documentation_change_fields_new_text",
                },
                addDocumentationChange:
                    "str_procedures_decision_amendment_data_add_documentation_change",
                removeDocumentationChange:
                    "str_procedures_decision_amendment_data_remove_documentation_change",
                dispositiveItems:
                    "str_procedures_decision_amendment_data_dispositive_items",
                dispositiveItem:
                    "str_procedures_decision_amendment_data_dispositive_item",
                addDispositiveItem:
                    "str_procedures_decision_amendment_data_add_dispositive_item",
                removeDispositiveItem:
                    "str_procedures_decision_amendment_data_remove_dispositive_item",
            },
            approvalAct: {
                approvalActAuthority:
                    "str_procedures_decision_approval_act_approval_act_authority",
                approvalActNumber:
                    "str_procedures_decision_approval_act_approval_act_number",
                approvalActDate:
                    "str_procedures_decision_approval_act_approval_act_date",
                signatoryName:
                    "str_procedures_decision_approval_act_signatory_name",
            },
            versions: {
                publicationMissing:
                    "str_procedures_decision_versions_publication_missing",
                publicationRequiredTitle:
                    "str_procedures_decision_versions_publication_required_title",
                publicationRequiredDescription:
                    "str_procedures_decision_versions_publication_required_description",
                goToPublicationForm:
                    "str_procedures_decision_versions_go_to_publication_form",
                forSigning: "str_procedures_decision_versions_for_signing",
                types: {
                    preliminaryControl:
                        "str_procedures_decision_versions_types_preliminary_control",
                    councilApproval: {
                        state: "str_procedures_decision_versions_types_council_approval_state",
                        municipal:
                            "str_procedures_decision_versions_types_council_approval_municipal",
                    },
                    concedentSignature:
                        "str_procedures_decision_versions_types_concedent_signature",
                },
            },
            signing: {
                sectionTitle: "str_procedures_decision_signing_section_title",
                hint: "str_procedures_decision_signing_hint",
                notYetAvailable:
                    "str_procedures_decision_signing_not_yet_available",
                decisionNumber:
                    "str_procedures_decision_signing_decision_number",
                decisionDate: "str_procedures_decision_signing_decision_date",
                signedDocument:
                    "str_procedures_decision_signing_signed_document",
                submit: "str_procedures_decision_signing_submit",
                submitting: "str_procedures_decision_signing_submitting",
                signed: "str_procedures_decision_signing_signed",
                signedBadge: "str_procedures_decision_signing_signed_badge",
                downloadSigned:
                    "str_procedures_decision_signing_download_signed",
            },
        },
        concessionaireSelectionDecision: {
            start: "str_procedures_concessionaire_selection_decision_start",
            starting:
                "str_procedures_concessionaire_selection_decision_starting",
            started: "str_procedures_concessionaire_selection_decision_started",
            startSecondRank:
                "str_procedures_concessionaire_selection_decision_start_second_rank",
            startingSecondRank:
                "str_procedures_concessionaire_selection_decision_starting_second_rank",
            startedSecondRank:
                "str_procedures_concessionaire_selection_decision_started_second_rank",
            secondRankNotice:
                "str_procedures_concessionaire_selection_decision_second_rank_notice",
            delete: "str_procedures_concessionaire_selection_decision_delete",
            deleting:
                "str_procedures_concessionaire_selection_decision_deleting",
            deleted: "str_procedures_concessionaire_selection_decision_deleted",
            deleteConfirmTitle:
                "str_procedures_concessionaire_selection_decision_delete_confirm_title",
            deleteConfirmDescription:
                "str_procedures_concessionaire_selection_decision_delete_confirm_description",
            procedureTerminatedNotice:
                "str_procedures_concessionaire_selection_decision_procedure_terminated_notice",
            statuses: {
                draft: "str_procedures_concessionaire_selection_decision_statuses_draft",
                readyForDownload:
                    "str_procedures_concessionaire_selection_decision_statuses_ready_for_download",
                readyForSign:
                    "str_procedures_concessionaire_selection_decision_statuses_ready_for_sign",
                signed: "str_procedures_concessionaire_selection_decision_statuses_signed",
            },
            tabs: {
                data: "str_procedures_concessionaire_selection_decision_tabs_data",
                documents:
                    "str_procedures_concessionaire_selection_decision_tabs_documents",
            },
            data: {
                openingDecisionReference:
                    "str_procedures_concessionaire_selection_decision_data_opening_decision_reference",
                repeatOpeningDecisionReference:
                    "str_procedures_concessionaire_selection_decision_data_repeat_opening_decision_reference",
                previousAwardDecision:
                    "str_procedures_concessionaire_selection_decision_data_previous_award_decision",
                secondRankGroundTitle:
                    "str_procedures_concessionaire_selection_decision_data_second_rank_ground_title",
                secondRankAwardReason:
                    "str_procedures_concessionaire_selection_decision_data_second_rank_award_reason",
                secondRankAwardReasons: {
                    missingEvidence:
                        "str_procedures_concessionaire_selection_decision_data_second_rank_award_reasons_missing_evidence",
                    refusedContract:
                        "str_procedures_concessionaire_selection_decision_data_second_rank_award_reasons_refused_contract",
                },
                improvementConditionTitle:
                    "str_procedures_concessionaire_selection_decision_data_improvement_condition_title",
                improvementConditionRequired:
                    "str_procedures_concessionaire_selection_decision_data_improvement_condition_required",
                improvementConditions:
                    "str_procedures_concessionaire_selection_decision_data_improvement_conditions",
                commissionTitle:
                    "str_procedures_concessionaire_selection_decision_data_commission_title",
                commissionProtocolNumber:
                    "str_procedures_concessionaire_selection_decision_data_commission_protocol_number",
                commissionProtocolDate:
                    "str_procedures_concessionaire_selection_decision_data_commission_protocol_date",
                commissionAppointmentAct:
                    "str_procedures_concessionaire_selection_decision_data_commission_appointment_act",
                commissionAppointmentActHint:
                    "str_procedures_concessionaire_selection_decision_data_commission_appointment_act_hint",
                otherFactualCircumstances:
                    "str_procedures_concessionaire_selection_decision_data_other_factual_circumstances",
                participantTitle:
                    "str_procedures_concessionaire_selection_decision_data_participant_title",
                participantName:
                    "str_procedures_concessionaire_selection_decision_data_participant_name",
                participantRegistrationData:
                    "str_procedures_concessionaire_selection_decision_data_participant_registration_data",
                participantNationality:
                    "str_procedures_concessionaire_selection_decision_data_participant_nationality",
                participantIsGroup:
                    "str_procedures_concessionaire_selection_decision_data_participant_is_group",
                groupMembers:
                    "str_procedures_concessionaire_selection_decision_data_group_members",
                groupMemberName:
                    "str_procedures_concessionaire_selection_decision_data_group_member_name",
                groupMemberRegistrationData:
                    "str_procedures_concessionaire_selection_decision_data_group_member_registration_data",
                addGroupMember:
                    "str_procedures_concessionaire_selection_decision_data_add_group_member",
                removeGroupMember:
                    "str_procedures_concessionaire_selection_decision_data_remove_group_member",
                groupRepresentative:
                    "str_procedures_concessionaire_selection_decision_data_group_representative",
                requirementsTitle:
                    "str_procedures_concessionaire_selection_decision_data_requirements_title",
                technicalFunctionalRequirements:
                    "str_procedures_concessionaire_selection_decision_data_technical_functional_requirements",
                technicalFunctionalRequirement:
                    "str_procedures_concessionaire_selection_decision_data_technical_functional_requirement",
                addTechnicalFunctionalRequirement:
                    "str_procedures_concessionaire_selection_decision_data_add_technical_functional_requirement",
                removeTechnicalFunctionalRequirement:
                    "str_procedures_concessionaire_selection_decision_data_remove_technical_functional_requirement",
                concessionValue:
                    "str_procedures_concessionaire_selection_decision_data_concession_value",
                concessionValueHint:
                    "str_procedures_concessionaire_selection_decision_data_concession_value_hint",
                otherFinancialEconomicRequirements:
                    "str_procedures_concessionaire_selection_decision_data_other_financial_economic_requirements",
                otherFinancialEconomicRequirement:
                    "str_procedures_concessionaire_selection_decision_data_other_financial_economic_requirement",
                addOtherFinancialEconomicRequirement:
                    "str_procedures_concessionaire_selection_decision_data_add_other_financial_economic_requirement",
                removeOtherFinancialEconomicRequirement:
                    "str_procedures_concessionaire_selection_decision_data_remove_other_financial_economic_requirement",
                legalRequirements:
                    "str_procedures_concessionaire_selection_decision_data_legal_requirements",
                legalRequirement:
                    "str_procedures_concessionaire_selection_decision_data_legal_requirement",
                addLegalRequirement:
                    "str_procedures_concessionaire_selection_decision_data_add_legal_requirement",
                removeLegalRequirement:
                    "str_procedures_concessionaire_selection_decision_data_remove_legal_requirement",
                contractSigningSubject:
                    "str_procedures_concessionaire_selection_decision_data_contract_signing_subject",
                contractSigningSubjects: {
                    awardedParticipant:
                        "str_procedures_concessionaire_selection_decision_data_contract_signing_subjects_awarded_participant",
                    projectCompanyArt21:
                        "str_procedures_concessionaire_selection_decision_data_contract_signing_subjects_project_company_art21",
                    publicPrivateCompanyArt22:
                        "str_procedures_concessionaire_selection_decision_data_contract_signing_subjects_public_private_company_art22",
                },
                contractSigningTermDays:
                    "str_procedures_concessionaire_selection_decision_data_contract_signing_term_days",
                dispositiveItems:
                    "str_procedures_concessionaire_selection_decision_data_dispositive_items",
                dispositiveItem:
                    "str_procedures_concessionaire_selection_decision_data_dispositive_item",
                addDispositiveItem:
                    "str_procedures_concessionaire_selection_decision_data_add_dispositive_item",
                removeDispositiveItem:
                    "str_procedures_concessionaire_selection_decision_data_remove_dispositive_item",
                motives:
                    "str_procedures_concessionaire_selection_decision_data_motives",
                notificationText:
                    "str_procedures_concessionaire_selection_decision_data_notification_text",
            },
            complete: {
                submit: "str_procedures_concessionaire_selection_decision_complete_submit",
                submitting:
                    "str_procedures_concessionaire_selection_decision_complete_submitting",
                completed:
                    "str_procedures_concessionaire_selection_decision_complete_completed",
                confirmTitle:
                    "str_procedures_concessionaire_selection_decision_complete_confirm_title",
                confirmDescription:
                    "str_procedures_concessionaire_selection_decision_complete_confirm_description",
                alreadyCompleted:
                    "str_procedures_concessionaire_selection_decision_complete_already_completed",
                procedureTerminated:
                    "str_procedures_concessionaire_selection_decision_complete_procedure_terminated",
            },
        },
        terminationDecision: {
            start: "str_procedures_termination_decision_start",
            procedureCompletedNotice:
                "str_procedures_termination_decision_procedure_completed_notice",
            starting: "str_procedures_termination_decision_starting",
            started: "str_procedures_termination_decision_started",
            startConfirmTitle:
                "str_procedures_termination_decision_start_confirm_title",
            startConfirmDescription:
                "str_procedures_termination_decision_start_confirm_description",
            delete: "str_procedures_termination_decision_delete",
            deleting: "str_procedures_termination_decision_deleting",
            deleted: "str_procedures_termination_decision_deleted",
            deleteConfirmTitle:
                "str_procedures_termination_decision_delete_confirm_title",
            deleteConfirmDescription:
                "str_procedures_termination_decision_delete_confirm_description",
            terminate: "str_procedures_termination_decision_terminate",
            terminating: "str_procedures_termination_decision_terminating",
            terminated: "str_procedures_termination_decision_terminated",
            terminateConfirmTitle:
                "str_procedures_termination_decision_terminate_confirm_title",
            terminateConfirmDescription:
                "str_procedures_termination_decision_terminate_confirm_description",
            terminateRepeatHint:
                "str_procedures_termination_decision_terminate_repeat_hint",
            initialData: {
                decisionType:
                    "str_procedures_termination_decision_initial_data_decision_type",
                decisionTypePlaceholder:
                    "str_procedures_termination_decision_initial_data_decision_type_placeholder",
                decisionTypes: {
                    terminateOnly:
                        "str_procedures_termination_decision_initial_data_decision_types_terminate_only",
                    terminateAndRepeatProcedure:
                        "str_procedures_termination_decision_initial_data_decision_types_terminate_and_repeat_procedure",
                    terminateAndNewProcedure:
                        "str_procedures_termination_decision_initial_data_decision_types_terminate_and_new_procedure",
                },
                legalBasis:
                    "str_procedures_termination_decision_initial_data_legal_basis",
                legalBasisPlaceholder:
                    "str_procedures_termination_decision_initial_data_legal_basis_placeholder",
                legalBases: {
                    art117_1_1:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_1",
                    art117_1_2_art102_1_3:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_2_art102_1_3",
                    art117_1_3:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_3",
                    art117_1_4:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_4",
                    art117_1_5:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_5",
                    art117_1_6:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_6",
                    art117_1_7_art115a_1_2_1:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_1_7_art115a_1_2_1",
                    art117_2_sentence1_art29_3:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_2_sentence1_art29_3",
                    art117_2_sentence2:
                        "str_procedures_termination_decision_initial_data_legal_bases_art117_2_sentence2",
                },
                factualCircumstances:
                    "str_procedures_termination_decision_initial_data_factual_circumstances",
                motives:
                    "str_procedures_termination_decision_initial_data_motives",
                dispositiveItems:
                    "str_procedures_termination_decision_initial_data_dispositive_items",
                dispositiveItem:
                    "str_procedures_termination_decision_initial_data_dispositive_item",
                addDispositiveItem:
                    "str_procedures_termination_decision_initial_data_add_dispositive_item",
                removeDispositiveItem:
                    "str_procedures_termination_decision_initial_data_remove_dispositive_item",
            },
            newProcedure: {
                sectionTitle:
                    "str_procedures_termination_decision_new_procedure_section_title",
                concessionName:
                    "str_procedures_termination_decision_new_procedure_concession_name",
                openingNoticeType:
                    "str_procedures_termination_decision_new_procedure_opening_notice_type",
                openingNoticeTypePlaceholder:
                    "str_procedures_termination_decision_new_procedure_opening_notice_type_placeholder",
                openingNoticeTypes: {
                    concessionNotice:
                        "str_procedures_termination_decision_new_procedure_opening_notice_types_concession_notice",
                    priorInformationNotice:
                        "str_procedures_termination_decision_new_procedure_opening_notice_types_prior_information_notice",
                    nationalNotice:
                        "str_procedures_termination_decision_new_procedure_opening_notice_types_national_notice",
                },
                hasContractEntryConditions:
                    "str_procedures_termination_decision_new_procedure_has_contract_entry_conditions",
                contractEntryConditions:
                    "str_procedures_termination_decision_new_procedure_contract_entry_conditions",
                condition:
                    "str_procedures_termination_decision_new_procedure_condition",
                term: "str_procedures_termination_decision_new_procedure_term",
                addContractEntryCondition:
                    "str_procedures_termination_decision_new_procedure_add_contract_entry_condition",
                removeContractEntryCondition:
                    "str_procedures_termination_decision_new_procedure_remove_contract_entry_condition",
            },
            repeatProcedure: {
                sectionTitle:
                    "str_procedures_termination_decision_repeat_procedure_section_title",
                conditionType:
                    "str_procedures_termination_decision_repeat_procedure_condition_type",
                conditionTypes: {
                    sameConditionsExceptDeadlines:
                        "str_procedures_termination_decision_repeat_procedure_condition_types_same_conditions_except_deadlines",
                    withApprovedChanges:
                        "str_procedures_termination_decision_repeat_procedure_condition_types_with_approved_changes",
                },
                openingNoticeChanges:
                    "str_procedures_termination_decision_repeat_procedure_opening_notice_changes",
                documentationChanges:
                    "str_procedures_termination_decision_repeat_procedure_documentation_changes",
                noticeSectionReference:
                    "str_procedures_termination_decision_repeat_procedure_notice_section_reference",
                documentSectionReference:
                    "str_procedures_termination_decision_repeat_procedure_document_section_reference",
                allowedChangesInstruction:
                    "str_procedures_termination_decision_repeat_procedure_allowed_changes_instruction",
                oldText:
                    "str_procedures_termination_decision_repeat_procedure_old_text",
                newText:
                    "str_procedures_termination_decision_repeat_procedure_new_text",
                addChange:
                    "str_procedures_termination_decision_repeat_procedure_add_change",
                removeChange:
                    "str_procedures_termination_decision_repeat_procedure_remove_change",
            },
        },
        basicData: {
            title: "str_procedures_basic_data_title",
            subtitle: "str_procedures_basic_data_subtitle",
            saved: "str_procedures_basic_data_saved",
            subjectLockedHint: "str_procedures_basic_data_subject_locked_hint",
            subjectLockedAmendmentHint:
                "str_procedures_basic_data_subject_locked_amendment_hint",
            yes: "str_procedures_basic_data_yes",
            no: "str_procedures_basic_data_no",
            jointConcession: {
                title: "str_procedures_basic_data_joint_concession_title",
                description:
                    "str_procedures_basic_data_joint_concession_description",
            },
            nameSection: {
                title: "str_procedures_basic_data_name_section_title",
                concessionName:
                    "str_procedures_basic_data_name_section_concession_name",
                concedentName:
                    "str_procedures_basic_data_name_section_concedent_name",
                jointConcedentName:
                    "str_procedures_basic_data_name_section_joint_concedent_name",
            },
            thresholdSection: {
                title: "str_procedures_basic_data_threshold_section_title",
                above: "str_procedures_basic_data_threshold_section_above",
                below: "str_procedures_basic_data_threshold_section_below",
            },
            subjectSection: {
                title: "str_procedures_basic_data_subject_section_title",
                subjectType:
                    "str_procedures_basic_data_subject_section_subject_type",
                construction:
                    "str_procedures_basic_data_subject_section_construction",
                services: "str_procedures_basic_data_subject_section_services",
                cpvMain: "str_procedures_basic_data_subject_section_cpv_main",
                cpvAdditional:
                    "str_procedures_basic_data_subject_section_cpv_additional",
                shortDescription:
                    "str_procedures_basic_data_subject_section_short_description",
                isSectorActivity:
                    "str_procedures_basic_data_subject_section_is_sector_activity",
                isReservedConcession:
                    "str_procedures_basic_data_subject_section_is_reserved_concession",
                constructionSubTypes:
                    "str_procedures_basic_data_subject_section_construction_sub_types",
                servicesSubTypes:
                    "str_procedures_basic_data_subject_section_services_sub_types",
            },
            constructionSubTypes: {
                newBuild:
                    "str_procedures_basic_data_construction_sub_types_new_build",
                reconstruction:
                    "str_procedures_basic_data_construction_sub_types_reconstruction",
                maintenance:
                    "str_procedures_basic_data_construction_sub_types_maintenance",
                services101:
                    "str_procedures_basic_data_construction_sub_types_services_10_1",
                socialAnnex3:
                    "str_procedures_basic_data_construction_sub_types_social_annex_3",
                business:
                    "str_procedures_basic_data_construction_sub_types_business",
            },
            servicesSubTypes: {
                construction723:
                    "str_procedures_basic_data_services_sub_types_construction_7_2_3",
                socialAnnex3:
                    "str_procedures_basic_data_services_sub_types_social_annex_3",
                business:
                    "str_procedures_basic_data_services_sub_types_business",
            },
            businessActivitiesSection: {
                title: "str_procedures_basic_data_business_activities_section_title",
                hint: "str_procedures_basic_data_business_activities_section_hint",
                description:
                    "str_procedures_basic_data_business_activities_section_description",
                addActivity:
                    "str_procedures_basic_data_business_activities_section_add_activity",
                removeActivity:
                    "str_procedures_basic_data_business_activities_section_remove_activity",
            },
            objectSection: {
                title: "str_procedures_basic_data_object_section_title",
                settlement:
                    "str_procedures_basic_data_object_section_settlement",
                municipality:
                    "str_procedures_basic_data_object_section_municipality",
                nutsCode: "str_procedures_basic_data_object_section_nuts_code",
                shortDescription:
                    "str_procedures_basic_data_object_section_short_description",
                concessionTerritory:
                    "str_procedures_basic_data_object_section_concession_territory",
                hasAccessories:
                    "str_procedures_basic_data_object_section_has_accessories",
                accessoriesDescription:
                    "str_procedures_basic_data_object_section_accessories_description",
                searchPlaceholder:
                    "str_procedures_basic_data_object_section_search_placeholder",
                noResults:
                    "str_procedures_basic_data_object_section_no_results",
                geoLat: "str_procedures_basic_data_object_section_geo_lat",
                geoLng: "str_procedures_basic_data_object_section_geo_lng",
                mapSearchPlaceholder:
                    "str_procedures_basic_data_object_section_map_search_placeholder",
                mapMissingApiKey:
                    "str_procedures_basic_data_object_section_map_missing_api_key",
            },
            termsSection: {
                title: "str_procedures_basic_data_terms_section_title",
                estimatedValueEur:
                    "str_procedures_basic_data_terms_section_estimated_value_eur",
                maxDurationMonths:
                    "str_procedures_basic_data_terms_section_max_duration_months",
                procedureType:
                    "str_procedures_basic_data_terms_section_procedure_type",
                procedureTypePlaceholder:
                    "str_procedures_basic_data_terms_section_procedure_type_placeholder",
                durationCanChangeByOffer:
                    "str_procedures_basic_data_terms_section_duration_can_change_by_offer",
                durationCanChangeByOfferYes:
                    "str_procedures_basic_data_terms_section_duration_can_change_by_offer_yes",
                durationCanChangeByOfferNo:
                    "str_procedures_basic_data_terms_section_duration_can_change_by_offer_no",
                submissionDeadline:
                    "str_procedures_basic_data_terms_section_submission_deadline",
                submissionDeadlineDate:
                    "str_procedures_basic_data_terms_section_submission_deadline_date",
                submissionDeadlineTime:
                    "str_procedures_basic_data_terms_section_submission_deadline_time",
            },
            procedureTypes: {
                open: "str_procedures_basic_data_procedure_types_open",
                competitiveNegotiation:
                    "str_procedures_basic_data_procedure_types_competitive_negotiation",
                competitiveDialogue:
                    "str_procedures_basic_data_procedure_types_competitive_dialogue",
                socialSpecific:
                    "str_procedures_basic_data_procedure_types_social_specific",
            },
            criteriaSection: {
                title: "str_procedures_basic_data_criteria_section_title",
                awardCriteria:
                    "str_procedures_basic_data_criteria_section_award_criteria",
                hint: "str_procedures_basic_data_criteria_section_hint",
                criterionName:
                    "str_procedures_basic_data_criteria_section_criterion_name",
                weight: "str_procedures_basic_data_criteria_section_weight",
                add: "str_procedures_basic_data_criteria_section_add",
                remove: "str_procedures_basic_data_criteria_section_remove",
                sum: "str_procedures_basic_data_criteria_section_sum",
            },
            euSection: {
                euFunded: "str_procedures_basic_data_eu_section_eu_funded",
                projectInfo:
                    "str_procedures_basic_data_eu_section_project_info",
            },
        },
        map: {
            detailsLinkLabel: "str_procedures_map_details_link_label",
        },
    },
    contentLibrary: {
        errors: {
            systemFolderAccessCannotBeUpdated:
                "str_content_library_errors_system_folder_access_cannot_be_updated",
            folderAccessAlreadyGranted:
                "str_content_library_errors_folder_access_already_granted",
            folderAccessNotFound:
                "str_content_library_errors_folder_access_not_found",
            folderAccessGrantedByParent:
                "str_content_library_errors_folder_access_granted_by_parent",
            folderAlreadyIsConcedentRoot:
                "str_content_library_errors_folder_already_is_concedent_root",
            folderIsNotConcedentRoot:
                "str_content_library_errors_folder_is_not_concedent_root",
            folderNotFound: "str_content_library_errors_folder_not_found",
            folderAccessDenied:
                "str_content_library_errors_folder_access_denied",
            fileNotFound: "str_content_library_errors_file_not_found",
            systemFolderCannotBeRenamed:
                "str_content_library_errors_system_folder_cannot_be_renamed",
            systemFolderVisibilityCannotBeChanged:
                "str_content_library_errors_system_folder_visibility_cannot_be_changed",
            fileVisibilityRequiresPublicParentFolder:
                "str_content_library_errors_file_visibility_requires_public_parent_folder",
            systemFolderCannotBeDeleted:
                "str_content_library_errors_system_folder_cannot_be_deleted",
            publicContentItemNotFound:
                "str_content_library_errors_public_content_item_not_found",
            externalLinkTypeMismatch:
                "str_content_library_errors_external_link_type_mismatch",
            internalLinkTypeMismatch:
                "str_content_library_errors_internal_link_type_mismatch",
            internalLinkTargetMustBePublic:
                "str_content_library_errors_internal_link_target_must_be_public",
            referencedByPublicContent:
                "str_content_library_errors_referenced_by_public_content",
            itemOrContentsReferencedByPublicContent:
                "str_content_library_errors_item_or_contents_referenced_by_public_content",
        },
        folderContent: {
            root: "str_content_library_folder_content_root",
            name: "str_content_library_folder_content_name",
            visibility: "str_content_library_folder_content_visibility",
            empty: "str_content_library_folder_content_empty",
            actions: "str_content_library_folder_content_actions",
            rename: "str_content_library_folder_content_rename",
            delete: "str_content_library_folder_content_delete",
        },
        folder: {
            public: "str_content_library_folder_public",
            hidden: "str_content_library_folder_hidden",
        },
        file: {
            public: "str_content_library_file_public",
            hidden: "str_content_library_file_hidden",
        },
        publicContent: {
            title: "str_content_library_public_content_title",
            additionalInformationTitle:
                "str_content_library_public_content_additional_information_title",
            externalResourcesTitle:
                "str_content_library_public_content_external_resources_title",
            internalResourcesTitle:
                "str_content_library_public_content_internal_resources_title",
            empty: "str_content_library_public_content_empty",
            add: "str_content_library_public_content_add",
            addExternalLink:
                "str_content_library_public_content_add_external_link",
            addInternalLink:
                "str_content_library_public_content_add_internal_link",
            addPage: "str_content_library_public_content_add_page",
            addReferencePage:
                "str_content_library_public_content_add_reference_page",
            referencePagesTitle:
                "str_content_library_public_content_reference_pages_title",
            public: "str_content_library_public_content_public",
            hidden: "str_content_library_public_content_hidden",
            cancel: "str_content_library_public_content_cancel",
            createSubmit: "str_content_library_public_content_create_submit",
            createSubmitting:
                "str_content_library_public_content_create_submitting",
            updateSubmit: "str_content_library_public_content_update_submit",
            updateSubmitting:
                "str_content_library_public_content_update_submitting",
            name: "str_content_library_public_content_name",
            namePlaceholder:
                "str_content_library_public_content_name_placeholder",
            isPublic: "str_content_library_public_content_is_public",
            content: "str_content_library_public_content_content",
            actions: "str_content_library_public_content_actions",
            preview: "str_content_library_public_content_preview",
            previewTargetNotPublicWarning:
                "str_content_library_public_content_preview_target_not_public_warning",
            previewNotPublicWarning:
                "str_content_library_public_content_preview_not_public_warning",
            delete: "str_content_library_public_content_delete",
            makePublic: "str_content_library_public_content_make_public",
            makePrivate: "str_content_library_public_content_make_private",
        },
        createExternalLink: {
            title: "str_content_library_create_external_link_title",
            url: "str_content_library_create_external_link_url",
            urlPlaceholder:
                "str_content_library_create_external_link_url_placeholder",
            created: "str_content_library_create_external_link_created",
        },
        createInternalLink: {
            title: "str_content_library_create_internal_link_title",
            selectTarget:
                "str_content_library_create_internal_link_select_target",
            empty: "str_content_library_create_internal_link_empty",
            expandFolder:
                "str_content_library_create_internal_link_expand_folder",
            collapseFolder:
                "str_content_library_create_internal_link_collapse_folder",
            created: "str_content_library_create_internal_link_created",
        },
        updateInternalLink: {
            title: "str_content_library_update_internal_link_title",
            saved: "str_content_library_update_internal_link_saved",
        },
        updateExternalLink: {
            title: "str_content_library_update_external_link_title",
            saved: "str_content_library_update_external_link_saved",
        },
        createPage: {
            title: "str_content_library_create_page_title",
            created: "str_content_library_create_page_created",
            draftCreationFailed:
                "str_content_library_create_page_draft_creation_failed",
        },
        updatePage: {
            title: "str_content_library_update_page_title",
            saved: "str_content_library_update_page_saved",
        },
        createReferencePage: {
            title: "str_content_library_create_reference_page_title",
            created: "str_content_library_create_reference_page_created",
            draftCreationFailed:
                "str_content_library_create_reference_page_draft_creation_failed",
        },
        updateReferencePage: {
            title: "str_content_library_update_reference_page_title",
            saved: "str_content_library_update_reference_page_saved",
        },
        createFolder: {
            open: "str_content_library_create_folder_open",
            title: "str_content_library_create_folder_title",
            close: "str_content_library_create_folder_close",
            name: "str_content_library_create_folder_name",
            namePlaceholder:
                "str_content_library_create_folder_name_placeholder",
            submit: "str_content_library_create_folder_submit",
            submitting: "str_content_library_create_folder_submitting",
            created: "str_content_library_create_folder_created",
        },
        uploadFile: {
            choose: "str_content_library_upload_file_choose",
            uploading: "str_content_library_upload_file_uploading",
            uploaded: "str_content_library_upload_file_uploaded",
            invalidFile: "str_content_library_upload_file_invalid_file",
            uploadFailed: "str_content_library_upload_file_upload_failed",
        },
        downloadFile: {
            download: "str_content_library_download_file_download",
        },
        downloadFolder: {
            download: "str_content_library_download_folder_download",
            downloadAriaLabel:
                "str_content_library_download_folder_download_aria_label",
        },
        renameFolder: {
            title: "str_content_library_rename_folder_title",
            name: "str_content_library_rename_folder_name",
            namePlaceholder:
                "str_content_library_rename_folder_name_placeholder",
            submit: "str_content_library_rename_folder_submit",
            submitting: "str_content_library_rename_folder_submitting",
            renamed: "str_content_library_rename_folder_renamed",
        },
        renameFile: {
            title: "str_content_library_rename_file_title",
            name: "str_content_library_rename_file_name",
            namePlaceholder: "str_content_library_rename_file_name_placeholder",
            submit: "str_content_library_rename_file_submit",
            submitting: "str_content_library_rename_file_submitting",
            renamed: "str_content_library_rename_file_renamed",
        },
        changeVisibility: {
            folderMakePublic:
                "str_content_library_change_visibility_folder_make_public",
            folderMakePrivate:
                "str_content_library_change_visibility_folder_make_private",
            folderToPublicTitle:
                "str_content_library_change_visibility_folder_to_public_title",
            folderToPublicDescription:
                "str_content_library_change_visibility_folder_to_public_description",
            folderToPrivateTitle:
                "str_content_library_change_visibility_folder_to_private_title",
            folderToPrivateDescription:
                "str_content_library_change_visibility_folder_to_private_description",
            fileMakePublic:
                "str_content_library_change_visibility_file_make_public",
            fileMakePrivate:
                "str_content_library_change_visibility_file_make_private",
            fileToPublicTitle:
                "str_content_library_change_visibility_file_to_public_title",
            fileToPublicDescription:
                "str_content_library_change_visibility_file_to_public_description",
            fileToPrivateTitle:
                "str_content_library_change_visibility_file_to_private_title",
            fileToPrivateDescription:
                "str_content_library_change_visibility_file_to_private_description",
            updated: "str_content_library_change_visibility_updated",
        },
        folderAccess: {
            manageAccess: "str_content_library_folder_access_manage_access",
            organizationsLabel:
                "str_content_library_folder_access_organizations_label",
            noOrganizationsFound:
                "str_content_library_folder_access_no_organizations_found",
            lockedByParentTooltip:
                "str_content_library_folder_access_locked_by_parent_tooltip",
            save: "str_content_library_folder_access_save",
            confirmTitle: "str_content_library_folder_access_confirm_title",
            confirmDescription:
                "str_content_library_folder_access_confirm_description",
            updated: "str_content_library_folder_access_updated",
        },
        deleteFolder: {
            confirmTitle: "str_content_library_delete_folder_confirm_title",
            confirmDescription:
                "str_content_library_delete_folder_confirm_description",
            confirmDescriptionWithContents:
                "str_content_library_delete_folder_confirm_description_with_contents",
            deleted: "str_content_library_delete_folder_deleted",
        },
        deleteFile: {
            confirmTitle: "str_content_library_delete_file_confirm_title",
            confirmDescription:
                "str_content_library_delete_file_confirm_description",
            deleted: "str_content_library_delete_file_deleted",
        },
        deletePublicContentItem: {
            confirmTitle:
                "str_content_library_delete_public_content_item_confirm_title",
            confirmDescription:
                "str_content_library_delete_public_content_item_confirm_description",
            deleted: "str_content_library_delete_public_content_item_deleted",
        },
        changePublicContentItemVisibility: {
            toPublicTitle:
                "str_content_library_change_public_content_item_visibility_to_public_title",
            toPublicDescription:
                "str_content_library_change_public_content_item_visibility_to_public_description",
            toPrivateTitle:
                "str_content_library_change_public_content_item_visibility_to_private_title",
            toPrivateDescription:
                "str_content_library_change_public_content_item_visibility_to_private_description",
            updated:
                "str_content_library_change_public_content_item_visibility_updated",
        },
    },
    richTextEditor: {
        placeholder: "str_rich_text_editor_placeholder",
        toolbar: {
            bold: "str_rich_text_editor_toolbar_bold",
            italic: "str_rich_text_editor_toolbar_italic",
            underline: "str_rich_text_editor_toolbar_underline",
            strike: "str_rich_text_editor_toolbar_strike",
            heading2: "str_rich_text_editor_toolbar_heading2",
            heading3: "str_rich_text_editor_toolbar_heading3",
            paragraph: "str_rich_text_editor_toolbar_paragraph",
            bulletList: "str_rich_text_editor_toolbar_bullet_list",
            orderedList: "str_rich_text_editor_toolbar_ordered_list",
            indent: "str_rich_text_editor_toolbar_indent",
            outdent: "str_rich_text_editor_toolbar_outdent",
            textAlignLeft: "str_rich_text_editor_toolbar_text_align_left",
            textAlignCenter: "str_rich_text_editor_toolbar_text_align_center",
            textAlignRight: "str_rich_text_editor_toolbar_text_align_right",
            textAlignJustify: "str_rich_text_editor_toolbar_text_align_justify",
            textColor: "str_rich_text_editor_toolbar_text_color",
            highlight: "str_rich_text_editor_toolbar_highlight",
            highlightColor: "str_rich_text_editor_toolbar_highlight_color",
            clearFormatting: "str_rich_text_editor_toolbar_clear_formatting",
            fontFamily: "str_rich_text_editor_toolbar_font_family",
            fontFamilyPlaceholder:
                "str_rich_text_editor_toolbar_font_family_placeholder",
            fontSize: "str_rich_text_editor_toolbar_font_size",
            fontSizePlaceholder:
                "str_rich_text_editor_toolbar_font_size_placeholder",
            blockquote: "str_rich_text_editor_toolbar_blockquote",
            codeBlock: "str_rich_text_editor_toolbar_code_block",
            horizontalRule: "str_rich_text_editor_toolbar_horizontal_rule",
            link: "str_rich_text_editor_toolbar_link",
            image: "str_rich_text_editor_toolbar_image",
            fileAttachment: "str_rich_text_editor_toolbar_file_attachment",
            table: "str_rich_text_editor_toolbar_table",
            undo: "str_rich_text_editor_toolbar_undo",
            redo: "str_rich_text_editor_toolbar_redo",
            externalEmbed: "str_rich_text_editor_toolbar_external_embed",
        },
        link: {
            dialogTitle: "str_rich_text_editor_link_dialog_title",
            urlLabel: "str_rich_text_editor_link_url_label",
            urlPlaceholder: "str_rich_text_editor_link_url_placeholder",
            insert: "str_rich_text_editor_link_insert",
            remove: "str_rich_text_editor_link_remove",
            cancel: "str_rich_text_editor_link_cancel",
        },
        table: {
            dialogTitle: "str_rich_text_editor_table_dialog_title",
            rowsLabel: "str_rich_text_editor_table_rows_label",
            columnsLabel: "str_rich_text_editor_table_columns_label",
            headerRowLabel: "str_rich_text_editor_table_header_row_label",
            insert: "str_rich_text_editor_table_insert",
            cancel: "str_rich_text_editor_table_cancel",
            addRowAbove: "str_rich_text_editor_table_add_row_above",
            addRowBelow: "str_rich_text_editor_table_add_row_below",
            deleteRow: "str_rich_text_editor_table_delete_row",
            addColumnBefore: "str_rich_text_editor_table_add_column_before",
            addColumnAfter: "str_rich_text_editor_table_add_column_after",
            deleteColumn: "str_rich_text_editor_table_delete_column",
            deleteTable: "str_rich_text_editor_table_delete_table",
            cellBackgroundColor:
                "str_rich_text_editor_table_cell_background_color",
            toggleHeaderRow: "str_rich_text_editor_table_toggle_header_row",
            toggleHeaderColumn:
                "str_rich_text_editor_table_toggle_header_column",
        },
        image: {
            uploading: "str_rich_text_editor_image_uploading",
            uploaded: "str_rich_text_editor_image_uploaded",
            invalidFile: "str_rich_text_editor_image_invalid_file",
            uploadFailed: "str_rich_text_editor_image_upload_failed",
            altLabel: "str_rich_text_editor_image_alt_label",
            widthLabel: "str_rich_text_editor_image_width_label",
            widthUnit: "str_rich_text_editor_image_width_unit",
            widthDecrease: "str_rich_text_editor_image_width_decrease",
            widthIncrease: "str_rich_text_editor_image_width_increase",
            widthReset: "str_rich_text_editor_image_width_reset",
            delete: "str_rich_text_editor_image_delete",
        },
        fileAttachment: {
            uploading: "str_rich_text_editor_file_attachment_uploading",
            uploaded: "str_rich_text_editor_file_attachment_uploaded",
            invalidFile: "str_rich_text_editor_file_attachment_invalid_file",
            uploadFailed: "str_rich_text_editor_file_attachment_upload_failed",
            download: "str_rich_text_editor_file_attachment_download",
            delete: "str_rich_text_editor_file_attachment_delete",
        },
        externalEmbed: {
            urlLabel: "str_rich_text_editor_external_embed_url_label",
            urlPlaceholder:
                "str_rich_text_editor_external_embed_url_placeholder",
            insert: "str_rich_text_editor_external_embed_insert",
            invalidUrl: "str_rich_text_editor_external_embed_invalid_url",
            supportedProvidersLabel:
                "str_rich_text_editor_external_embed_supported_providers_label",
            providers: {
                youtube: "str_rich_text_editor_external_embed_provider_youtube",
                nkrSpravki:
                    "str_rich_text_editor_external_embed_provider_nkr_spravki",
            },
        },
    },
    news: {
        feed: {
            empty: "str_news_feed_empty",
            searchPlaceholder: "str_news_feed_search_placeholder",
        },
        landing: {
            title: "str_news_landing_title",
            viewAll: "str_news_landing_view_all",
        },
        list: {
            title: "str_news_list_title",
            empty: "str_news_list_empty",
            createButton: "str_news_list_create_button",
            public: "str_news_list_public",
            hidden: "str_news_list_hidden",
            lastEdited: "str_news_list_last_edited",
            editAriaLabel: "str_news_list_edit_aria_label",
            actions: "str_news_list_actions",
            preview: "str_news_list_preview",
            lastPublished: "str_news_list_last_published",
        },
        errors: {
            notFound: "str_news_errors_not_found",
        },
        changeVisibility: {
            makePublic: "str_news_change_visibility_make_public",
            makePrivate: "str_news_change_visibility_make_private",
            toPublicTitle: "str_news_change_visibility_to_public_title",
            toPublicDescription:
                "str_news_change_visibility_to_public_description",
            toPrivateTitle: "str_news_change_visibility_to_private_title",
            toPrivateDescription:
                "str_news_change_visibility_to_private_description",
            updated: "str_news_change_visibility_updated",
        },
        delete: {
            trigger: "str_news_delete_trigger",
            confirmTitle: "str_news_delete_confirm_title",
            confirmDescription: "str_news_delete_confirm_description",
            deleted: "str_news_delete_deleted",
        },
        create: {
            title: "str_news_create_title",
            titleLabel: "str_news_create_title_label",
            titlePlaceholder: "str_news_create_title_placeholder",
            isPublic: "str_news_create_is_public",
            content: "str_news_create_content",
            draftCreationFailed: "str_news_create_draft_creation_failed",
            thumbnail: "str_news_create_thumbnail",
            thumbnailChoose: "str_news_create_thumbnail_choose",
            thumbnailUploading: "str_news_create_thumbnail_uploading",
            thumbnailUploaded: "str_news_create_thumbnail_uploaded",
            thumbnailRemove: "str_news_create_thumbnail_remove",
            thumbnailRemoved: "str_news_create_thumbnail_removed",
            invalidThumbnail: "str_news_create_invalid_thumbnail",
            uploadThumbnailFailed: "str_news_create_upload_thumbnail_failed",
            submit: "str_news_create_submit",
            submitting: "str_news_create_submitting",
            cancel: "str_news_create_cancel",
            created: "str_news_create_created",
        },
        update: {
            title: "str_news_update_title",
            submit: "str_news_update_submit",
            submitting: "str_news_update_submitting",
            updated: "str_news_update_updated",
            notFound: "str_news_update_not_found",
        },
        view: {
            notPublicWarning: "str_news_view_not_public_warning",
            publishedOn: "str_news_view_published_on",
        },
    },
    systemPages: {
        types: {
            accessibilityPolicy: "str_system_pages_types_accessibility_policy",
            privacyPolicy: "str_system_pages_types_privacy_policy",
            feedback: "str_system_pages_types_feedback",
            about: "str_system_pages_types_about",
        },
        list: {
            title: "str_system_pages_list_title",
            name: "str_system_pages_list_name",
            updatedAt: "str_system_pages_list_updated_at",
            notAuthored: "str_system_pages_list_not_authored",
        },
        update: {
            content: "str_system_pages_update_content",
            submit: "str_system_pages_update_submit",
            submitting: "str_system_pages_update_submitting",
            cancel: "str_system_pages_update_cancel",
            saved: "str_system_pages_update_saved",
        },
        view: {
            empty: "str_system_pages_view_empty",
        },
        validation: {
            invalidType: "str_system_pages_validation_invalid_type",
        },
    },
    preliminaryControl: {
        list: {
            title: "str_preliminary_control_list_title",
            name: "str_preliminary_control_list_name",
            createdAt: "str_preliminary_control_list_created_at",
            lastGeneratedAt: "str_preliminary_control_list_last_generated_at",
            notGenerated: "str_preliminary_control_list_not_generated",
            empty: "str_preliminary_control_list_empty",
            actions: "str_preliminary_control_list_actions",
        },
        create: {
            open: "str_preliminary_control_create_open",
            title: "str_preliminary_control_create_title",
            name: "str_preliminary_control_create_name",
            namePlaceholder: "str_preliminary_control_create_name_placeholder",
            submit: "str_preliminary_control_create_submit",
            submitting: "str_preliminary_control_create_submitting",
            close: "str_preliminary_control_create_close",
            created: "str_preliminary_control_create_created",
        },
        rename: {
            open: "str_preliminary_control_rename_open",
            title: "str_preliminary_control_rename_title",
            name: "str_preliminary_control_rename_name",
            namePlaceholder: "str_preliminary_control_rename_name_placeholder",
            submit: "str_preliminary_control_rename_submit",
            submitting: "str_preliminary_control_rename_submitting",
            close: "str_preliminary_control_rename_close",
            renamed: "str_preliminary_control_rename_renamed",
        },
        delete: {
            open: "str_preliminary_control_delete_open",
            confirmTitle: "str_preliminary_control_delete_confirm_title",
            confirmDescription:
                "str_preliminary_control_delete_confirm_description",
            confirm: "str_preliminary_control_delete_confirm",
            deleted: "str_preliminary_control_delete_deleted",
            generatedHint: "str_preliminary_control_delete_generated_hint",
        },
        tabs: {
            label: "str_preliminary_control_tabs_label",
            opinion: "str_preliminary_control_tabs_opinion",
            recommendationsReport:
                "str_preliminary_control_tabs_recommendations_report",
        },
        documentTypes: {
            opinion: "str_preliminary_control_document_types_opinion",
            recommendationsReport:
                "str_preliminary_control_document_types_recommendations_report",
        },
        editor: {
            content: "str_preliminary_control_editor_content",
            save: "str_preliminary_control_editor_save",
            saving: "str_preliminary_control_editor_saving",
            saved: "str_preliminary_control_editor_saved",
            generate: "str_preliminary_control_editor_generate",
            generating: "str_preliminary_control_editor_generating",
            generated: "str_preliminary_control_editor_generated",
        },
        versions: {
            title: "str_preliminary_control_versions_title",
            version: "str_preliminary_control_versions_version",
            versionNumber: "str_preliminary_control_versions_version_number",
            status: "str_preliminary_control_versions_status",
            active: "str_preliminary_control_versions_active",
            archived: "str_preliminary_control_versions_archived",
            generatedAt: "str_preliminary_control_versions_generated_at",
            draft: "str_preliminary_control_versions_draft",
            download: "str_preliminary_control_versions_download",
            downloadFailed: "str_preliminary_control_versions_download_failed",
        },
        pdf: {
            pageFooter: "str_preliminary_control_pdf_page_footer",
            fileNameVersion: "str_preliminary_control_pdf_file_name_version",
        },
        errors: {
            notFound: "str_preliminary_control_errors_not_found",
            documentChanged: "str_preliminary_control_errors_document_changed",
            emptyContent: "str_preliminary_control_errors_empty_content",
            alreadyGenerated:
                "str_preliminary_control_errors_already_generated",
            cannotDeleteGenerated:
                "str_preliminary_control_errors_cannot_delete_generated",
            invalidDocumentState:
                "str_preliminary_control_errors_invalid_document_state",
        },
    },
    concessions: {
        registry: {
            title: "str_concessions_registry_title",
            authenticatedIntro: "str_concessions_registry_authenticated_intro",
        },
        law: {
            zk: "str_concessions_law_zk",
            zuchk: "str_concessions_law_zuchk",
            zpb: "str_concessions_law_zpb",
            zv: "str_concessions_law_zv",
            zkAnnex4: "str_concessions_law_zk_annex4",
            abbreviated: {
                zk: "str_concessions_law_abbreviated_zk",
                annex4: "str_concessions_law_abbreviated_annex4",
                zuchk: "str_concessions_law_abbreviated_zuchk",
                zpb: "str_concessions_law_abbreviated_zpb",
                zv: "str_concessions_law_abbreviated_zv",
            },
        },
        subjectType: {
            construction: "str_concessions_subject_type_construction",
            services: "str_concessions_subject_type_services",
            use: "str_concessions_subject_type_use",
            mineralWater: "str_concessions_subject_type_mineral_water",
            seaBeach: "str_concessions_subject_type_sea_beach",
            undergroundResources:
                "str_concessions_subject_type_underground_resources",
            naturalResources: "str_concessions_subject_type_natural_resources",
        },
        status: {
            draft: "str_concessions_status_draft",
            pendingPublication: "str_concessions_status_pending_publication",
            open: "str_concessions_status_open",
            terminated: "str_concessions_status_terminated",
            deleted: "str_concessions_status_deleted",
        },
        documentType: {
            contractOriginal: "str_concessions_document_type_contract_original",
            contractAnnex: "str_concessions_document_type_contract_annex",
            selectionDecision:
                "str_concessions_document_type_selection_decision",
            grantDecision: "str_concessions_document_type_grant_decision",
            subcontractingInfo:
                "str_concessions_document_type_subcontracting_info",
            contractExecutionInfo:
                "str_concessions_document_type_contract_execution_info",
            other: "str_concessions_document_type_other",
            terminationAct: "str_concessions_document_type_termination_act",
            handoverProtocol: "str_concessions_document_type_handover_protocol",
            terminationOther: "str_concessions_document_type_termination_other",
            amendmentAgreement:
                "str_concessions_document_type_amendment_agreement",
            amendmentAgreementAnnex:
                "str_concessions_document_type_amendment_agreement_annex",
            amendmentDirectorateOpinion:
                "str_concessions_document_type_amendment_directorate_opinion",
            amendmentRecommendationsReport:
                "str_concessions_document_type_amendment_recommendations_report",
            amendmentDecision:
                "str_concessions_document_type_amendment_decision",
        },
        myConcessions: {
            title: "str_concessions_my_concessions_title",
            table: {
                publicationNumber:
                    "str_concessions_my_concessions_table_publication_number",
                notPublished:
                    "str_concessions_my_concessions_table_not_published",
                name: "str_concessions_my_concessions_table_name",
                law: "str_concessions_my_concessions_table_law",
                subject: "str_concessions_my_concessions_table_subject",
                status: "str_concessions_my_concessions_table_status",
                createdAt: "str_concessions_my_concessions_table_created_at",
                empty: "str_concessions_my_concessions_table_empty",
                filter: "str_concessions_my_concessions_table_filter",
                filterStatus:
                    "str_concessions_my_concessions_table_filter_status",
                filterLaw: "str_concessions_my_concessions_table_filter_law",
            },
            euThreshold: {
                above: "str_concessions_my_concessions_eu_threshold_above",
                below: "str_concessions_my_concessions_eu_threshold_below",
            },
            create: {
                open: "str_concessions_my_concessions_create_open",
                title: "str_concessions_my_concessions_create_title",
                law: "str_concessions_my_concessions_create_law",
                lawPlaceholder:
                    "str_concessions_my_concessions_create_law_placeholder",
                lawRequired:
                    "str_concessions_my_concessions_create_law_required",
                concessionName:
                    "str_concessions_my_concessions_create_concession_name",
                zkNotice: "str_concessions_my_concessions_create_zk_notice",
                lawZkAnnex4:
                    "str_concessions_my_concessions_create_law_zk_annex4",
                threshold: "str_concessions_my_concessions_create_threshold",
                thresholdAbove:
                    "str_concessions_my_concessions_create_threshold_above",
                thresholdBelow:
                    "str_concessions_my_concessions_create_threshold_below",
                thresholdRequired:
                    "str_concessions_my_concessions_create_threshold_required",
                submit: "str_concessions_my_concessions_create_submit",
                submitting: "str_concessions_my_concessions_create_submitting",
                close: "str_concessions_my_concessions_create_close",
                created: "str_concessions_my_concessions_create_created",
                profileRequired: {
                    title: "str_concessions_my_concessions_create_profile_required_title",
                    description:
                        "str_concessions_my_concessions_create_profile_required_description",
                    goToProfile:
                        "str_concessions_my_concessions_create_profile_required_go_to_profile",
                },
            },
        },
        detail: {
            // Document title for a concession that has no publication number
            // yet, so a draft's page is still named rather than blank.
            title: "str_concessions_detail_title",
            nav: {
                label: "str_concessions_detail_nav_label",
                basic: "str_concessions_detail_nav_basic",
                documents: "str_concessions_detail_nav_documents",
                publicationForm: "str_concessions_detail_nav_publication_form",
                forms: "str_concessions_detail_nav_forms",
                formsAndNotices: "str_concessions_detail_nav_forms_and_notices",
                publication: "str_concessions_detail_nav_publication",
                management: "str_concessions_detail_nav_management",
                concession: "str_concessions_detail_nav_concession",
                subcontractors: "str_concessions_detail_nav_subcontractors",
            },
            steps: {
                documentsTitle: "str_concessions_detail_steps_documents_title",
                publicationTitle:
                    "str_concessions_detail_steps_publication_title",
                publicationFormTitle:
                    "str_concessions_detail_steps_publication_form_title",
                formsTitle: "str_concessions_detail_steps_forms_title",
                formsAndNoticesTitle:
                    "str_concessions_detail_steps_forms_and_notices_title",
                managementTitle:
                    "str_concessions_detail_steps_management_title",
                subcontractorsTitle:
                    "str_concessions_detail_steps_subcontractors_title",
            },
            comingSoon: "str_concessions_detail_coming_soon",
            publicationNumber: "str_concessions_detail_publication_number",
            fromProcedure: {
                title: "str_concessions_detail_from_procedure_title",
                titleWithNumber:
                    "str_concessions_detail_from_procedure_title_with_number",
                goToProcedure:
                    "str_concessions_detail_from_procedure_go_to_procedure",
            },
        },
        map: {
            detailsLinkLabel: "str_concessions_map_details_link_label",
        },
        publicRegister: {
            resultRange: "str_concessions_public_register_result_range",
            empty: "str_concessions_public_register_empty",
            openSearch: "str_concessions_public_register_open_search",
            concessionKinds: {
                state: "str_concessions_public_register_concession_kind_state",
                municipal:
                    "str_concessions_public_register_concession_kind_municipal",
                joint: "str_concessions_public_register_concession_kind_joint",
            },
            relatedProcedure: {
                with: "str_concessions_public_register_related_procedure_with",
                without:
                    "str_concessions_public_register_related_procedure_without",
            },
            euThreshold: {
                above: "str_concessions_public_register_eu_threshold_above",
                below: "str_concessions_public_register_eu_threshold_below",
            },
            card: {
                publicationNumberAndDate:
                    "str_concessions_public_register_card_publication_number_and_date",
                registryFileStatus:
                    "str_concessions_public_register_card_registry_file_status",
                europeanThreshold:
                    "str_concessions_public_register_card_european_threshold",
                relatedProcedure:
                    "str_concessions_public_register_card_related_procedure",
                concessionName:
                    "str_concessions_public_register_card_concession_name",
                concessionKind:
                    "str_concessions_public_register_card_concession_kind",
                concessionSubject:
                    "str_concessions_public_register_card_concession_subject",
                concedent: "str_concessions_public_register_card_concedent",
                jointConcedent:
                    "str_concessions_public_register_card_joint_concedent",
                concessionaire:
                    "str_concessions_public_register_card_concessionaire",
                location: "str_concessions_public_register_card_location",
                noData: "str_concessions_public_register_card_no_data",
            },
            filters: {
                title: "str_concessions_public_register_filters_title",
                publicationNumber:
                    "str_concessions_public_register_filters_publication_number",
                concessionName:
                    "str_concessions_public_register_filters_concession_name",
                concedentName:
                    "str_concessions_public_register_filters_concedent_name",
                concessionaireName:
                    "str_concessions_public_register_filters_concessionaire_name",
                concessionKind:
                    "str_concessions_public_register_filters_concession_kind",
                concessionSubject:
                    "str_concessions_public_register_filters_concession_subject",
                status: "str_concessions_public_register_filters_status",
                district: "str_concessions_public_register_filters_district",
                municipality:
                    "str_concessions_public_register_filters_municipality",
                settlement:
                    "str_concessions_public_register_filters_settlement",
                threshold: "str_concessions_public_register_filters_threshold",
                relatedProcedure:
                    "str_concessions_public_register_filters_related_procedure",
                openedFrom:
                    "str_concessions_public_register_filters_opened_from",
                openedTo: "str_concessions_public_register_filters_opened_to",
                contractSignedFrom:
                    "str_concessions_public_register_filters_contract_signed_from",
                contractSignedTo:
                    "str_concessions_public_register_filters_contract_signed_to",
                contractStartsFrom:
                    "str_concessions_public_register_filters_contract_starts_from",
                contractStartsTo:
                    "str_concessions_public_register_filters_contract_starts_to",
                terminatedFrom:
                    "str_concessions_public_register_filters_terminated_from",
                terminatedTo:
                    "str_concessions_public_register_filters_terminated_to",
                sortBy: "str_concessions_public_register_filters_sort_by",
                sortDirection:
                    "str_concessions_public_register_filters_sort_direction",
                sortAscending:
                    "str_concessions_public_register_filters_sort_ascending",
                sortDescending:
                    "str_concessions_public_register_filters_sort_descending",
                sortByOpenedAt:
                    "str_concessions_public_register_filters_sort_by_opened_at",
                sortByPublicationNumber:
                    "str_concessions_public_register_filters_sort_by_publication_number",
                sortByConcessionName:
                    "str_concessions_public_register_filters_sort_by_concession_name",
                sortByStatus:
                    "str_concessions_public_register_filters_sort_by_status",
                anyPlaceholder:
                    "str_concessions_public_register_filters_any_placeholder",
                multiSelectNoResults:
                    "str_concessions_public_register_filters_multi_select_no_results",
                submit: "str_concessions_public_register_filters_submit",
                reset: "str_concessions_public_register_filters_reset",
                reversedRange:
                    "str_concessions_public_register_filters_reversed_range",
                minSearchLengthHint:
                    "str_concessions_public_register_filters_min_search_length_hint",
                minSearchLengthError:
                    "str_concessions_public_register_filters_min_search_length_error",
            },
            appliedFilters: {
                prefix: "str_concessions_public_register_applied_filters_prefix",
                publicationNumber:
                    "str_concessions_public_register_applied_filters_publication_number",
                concessionName:
                    "str_concessions_public_register_applied_filters_concession_name",
                concedentName:
                    "str_concessions_public_register_applied_filters_concedent_name",
                concessionaireName:
                    "str_concessions_public_register_applied_filters_concessionaire_name",
                concessionKind:
                    "str_concessions_public_register_applied_filters_concession_kind",
                concessionSubject:
                    "str_concessions_public_register_applied_filters_concession_subject",
                status: "str_concessions_public_register_applied_filters_status",
                district:
                    "str_concessions_public_register_applied_filters_district",
                municipality:
                    "str_concessions_public_register_applied_filters_municipality",
                settlement:
                    "str_concessions_public_register_applied_filters_settlement",
                threshold:
                    "str_concessions_public_register_applied_filters_threshold",
                relatedProcedure:
                    "str_concessions_public_register_applied_filters_related_procedure",
                openedFrom:
                    "str_concessions_public_register_applied_filters_opened_from",
                openedTo:
                    "str_concessions_public_register_applied_filters_opened_to",
                contractSignedFrom:
                    "str_concessions_public_register_applied_filters_contract_signed_from",
                contractSignedTo:
                    "str_concessions_public_register_applied_filters_contract_signed_to",
                contractStartsFrom:
                    "str_concessions_public_register_applied_filters_contract_starts_from",
                contractStartsTo:
                    "str_concessions_public_register_applied_filters_contract_starts_to",
                terminatedFrom:
                    "str_concessions_public_register_applied_filters_terminated_from",
                terminatedTo:
                    "str_concessions_public_register_applied_filters_terminated_to",
                removeAriaLabel:
                    "str_concessions_public_register_applied_filters_remove_aria_label",
                clearAll:
                    "str_concessions_public_register_applied_filters_clear_all",
            },
            landingSearch: {
                submit: "str_concessions_public_register_landing_submit",
            },
            export: {
                button: "str_concessions_public_register_export_button",
                excel: "str_concessions_public_register_export_excel",
                csv: "str_concessions_public_register_export_csv",
                fileName: "str_concessions_public_register_export_file_name",
                sheetName: "str_concessions_public_register_export_sheet_name",
                openedDateColumn:
                    "str_concessions_public_register_export_opened_date_column",
                contractSignedDateColumn:
                    "str_concessions_public_register_export_contract_signed_date_column",
                contractStartsDateColumn:
                    "str_concessions_public_register_export_contract_starts_date_column",
                terminatedDateColumn:
                    "str_concessions_public_register_export_terminated_date_column",
                truncatedNotice:
                    "str_concessions_public_register_export_truncated_notice",
            },
        },
        publicDetail: {
            title: "str_concessions_public_detail_title",
            batch: {
                title: "str_concessions_public_detail_batch_title",
                publicationNumber:
                    "str_concessions_public_detail_batch_publication_number",
                concessionName:
                    "str_concessions_public_detail_batch_concession_name",
            },
            basicInfo: {
                title: "str_concessions_public_detail_basic_info_title",
                relatedProcedure:
                    "str_concessions_public_detail_basic_info_related_procedure",
                europeanThreshold:
                    "str_concessions_public_detail_basic_info_european_threshold",
                law: "str_concessions_public_detail_basic_info_law",
                legalBasis:
                    "str_concessions_public_detail_basic_info_legal_basis",
                annex4LegalBasis:
                    "str_concessions_public_detail_basic_info_annex4_legal_basis",
                concessionKind:
                    "str_concessions_public_detail_basic_info_concession_kind",
                concessionSubject:
                    "str_concessions_public_detail_basic_info_concession_subject",
                subjectDescription:
                    "str_concessions_public_detail_basic_info_subject_description",
                concedent: "str_concessions_public_detail_basic_info_concedent",
                jointConcedent:
                    "str_concessions_public_detail_basic_info_joint_concedent",
                concessionaire:
                    "str_concessions_public_detail_basic_info_concessionaire",
                location: "str_concessions_public_detail_basic_info_location",
                objectDescription:
                    "str_concessions_public_detail_basic_info_object_description",
                concessionTerritory:
                    "str_concessions_public_detail_basic_info_concession_territory",
                contractValue:
                    "str_concessions_public_detail_basic_info_contract_value",
                contractSignedOn:
                    "str_concessions_public_detail_basic_info_contract_signed_on",
                contractStartsOn:
                    "str_concessions_public_detail_basic_info_contract_starts_on",
                contractDuration:
                    "str_concessions_public_detail_basic_info_contract_duration",
                contractDurationMonths:
                    "str_concessions_public_detail_basic_info_contract_duration_months",
                terminatedOn:
                    "str_concessions_public_detail_basic_info_terminated_on",
            },
            publications: {
                title: "str_concessions_public_detail_publications_title",
                document: "str_concessions_public_detail_publications_document",
                publishedAt:
                    "str_concessions_public_detail_publications_published_at",
                stateGazetteIssue:
                    "str_concessions_public_detail_publications_state_gazette_issue",
                stateGazetteIssueNumberOnly:
                    "str_concessions_public_detail_publications_state_gazette_issue_number_only",
                stateGazetteIssueNumberAndDate:
                    "str_concessions_public_detail_publications_state_gazette_issue_number_and_date",
                stateGazetteIssueDateOnly:
                    "str_concessions_public_detail_publications_state_gazette_issue_date_only",
                download: "str_concessions_public_detail_publications_download",
                awardNotice:
                    "str_concessions_public_detail_publications_award_notice",
                amendmentNotice:
                    "str_concessions_public_detail_publications_amendment_notice",
            },
            documents: {
                title: "str_concessions_public_detail_documents_title",
                empty: "str_concessions_public_detail_documents_empty",
                download: "str_concessions_public_detail_documents_download",
                publishedAt:
                    "str_concessions_public_detail_documents_published_at",
                versions: {
                    viewAll:
                        "str_concessions_public_detail_documents_versions_view_all",
                    title: "str_concessions_public_detail_documents_versions_title",
                    current:
                        "str_concessions_public_detail_documents_versions_current",
                    previous:
                        "str_concessions_public_detail_documents_versions_previous",
                },
            },
            executionInfo: {
                title: "str_concessions_public_detail_execution_info_title",
                reportingYear:
                    "str_concessions_public_detail_execution_info_reporting_year",
                publishedAt:
                    "str_concessions_public_detail_execution_info_published_at",
                download:
                    "str_concessions_public_detail_execution_info_download",
            },
            terminationInfo: {
                title: "str_concessions_public_detail_termination_info_title",
                publishedAt:
                    "str_concessions_public_detail_termination_info_published_at",
                document:
                    "str_concessions_public_detail_termination_info_document",
                download:
                    "str_concessions_public_detail_termination_info_download",
            },
            subcontractingContracts: {
                title: "str_concessions_public_detail_subcontracting_contracts_title",
                contractNumber:
                    "str_concessions_public_detail_subcontracting_contracts_contract_number",
                signedDate:
                    "str_concessions_public_detail_subcontracting_contracts_signed_date",
                providedToConcedentDate:
                    "str_concessions_public_detail_subcontracting_contracts_provided_to_concedent_date",
                effectiveDate:
                    "str_concessions_public_detail_subcontracting_contracts_effective_date",
                term: "str_concessions_public_detail_subcontracting_contracts_term",
                termMonths:
                    "str_concessions_public_detail_subcontracting_contracts_term_months",
                subcontractorCountry:
                    "str_concessions_public_detail_subcontracting_contracts_subcontractor_country",
                subcontractorRegister:
                    "str_concessions_public_detail_subcontracting_contracts_subcontractor_register",
                subcontractorNamedInApplication:
                    "str_concessions_public_detail_subcontracting_contracts_subcontractor_named_in_application",
                activities:
                    "str_concessions_public_detail_subcontracting_contracts_activities",
                yes: "str_concessions_public_detail_subcontracting_contracts_yes",
                no: "str_concessions_public_detail_subcontracting_contracts_no",
            },
        },
        amendmentComparison: {
            triggerButton:
                "str_concessions_amendment_comparison_trigger_button",
            dialogTitle: "str_concessions_amendment_comparison_dialog_title",
            noChanges: "str_concessions_amendment_comparison_no_changes",
            fieldLabel: "str_concessions_amendment_comparison_field_label",
            oldValueLabel:
                "str_concessions_amendment_comparison_old_value_label",
            newValueLabel:
                "str_concessions_amendment_comparison_new_value_label",
            basicData: {
                sectionTitle:
                    "str_concessions_amendment_comparison_basic_data_section_title",
            },
            documents: {
                sectionTitle:
                    "str_concessions_amendment_comparison_documents_section_title",
                addedLabel:
                    "str_concessions_amendment_comparison_documents_added_label",
                removedLabel:
                    "str_concessions_amendment_comparison_documents_removed_label",
                versionUploadedOn:
                    "str_concessions_amendment_comparison_documents_version_uploaded_on",
            },
            pdf: {
                downloadButton:
                    "str_concessions_amendment_comparison_pdf_download_button",
                downloading:
                    "str_concessions_amendment_comparison_pdf_downloading",
                exportFailed:
                    "str_concessions_amendment_comparison_pdf_export_failed",
                generatedAtLabel:
                    "str_concessions_amendment_comparison_pdf_generated_at_label",
            },
        },
        basicData: {
            title: "str_concessions_basic_data_title",
            subtitle: "str_concessions_basic_data_subtitle",
            lotFormSubtitle: "str_concessions_basic_data_lot_form_subtitle",
            saved: "str_concessions_basic_data_saved",
            subjectLockedHint: "str_concessions_basic_data_subject_locked_hint",
            subjectLockedAmendmentHint:
                "str_concessions_basic_data_subject_locked_amendment_hint",
            yes: "str_concessions_basic_data_yes",
            no: "str_concessions_basic_data_no",
            jointConcession: {
                title: "str_concessions_basic_data_joint_concession_title",
                description:
                    "str_concessions_basic_data_joint_concession_description",
            },
            locked: {
                pendingPublication:
                    "str_concessions_basic_data_locked_pending_publication",
                pendingLotFormProcessing:
                    "str_concessions_basic_data_locked_pending_lot_form_processing",
                open: "str_concessions_basic_data_locked_open",
                terminated: "str_concessions_basic_data_locked_terminated",
                deleted: "str_concessions_basic_data_locked_deleted",
            },
            nameSection: {
                title: "str_concessions_basic_data_name_section_title",
                concessionName:
                    "str_concessions_basic_data_name_section_concession_name",
                concedentName:
                    "str_concessions_basic_data_name_section_concedent_name",
                jointConcedentName:
                    "str_concessions_basic_data_name_section_joint_concedent_name",
                law: "str_concessions_basic_data_name_section_law",
            },
            subjectSection: {
                title: "str_concessions_basic_data_subject_section_title",
                subjectType:
                    "str_concessions_basic_data_subject_section_subject_type",
                shortDescription:
                    "str_concessions_basic_data_subject_section_short_description",
                constructionSubTypes:
                    "str_concessions_basic_data_subject_section_construction_sub_types",
                servicesSubTypes:
                    "str_concessions_basic_data_subject_section_services_sub_types",
                mainCpvCode:
                    "str_concessions_basic_data_subject_section_main_cpv_code",
                additionalCpvCodes:
                    "str_concessions_basic_data_subject_section_additional_cpv_codes",
                worksVolume:
                    "str_concessions_basic_data_subject_section_works_volume",
            },
            constructionSubTypes: {
                newBuild:
                    "str_concessions_basic_data_construction_sub_types_new_build",
                reconstruction:
                    "str_concessions_basic_data_construction_sub_types_reconstruction",
                maintenance:
                    "str_concessions_basic_data_construction_sub_types_maintenance",
                services101:
                    "str_concessions_basic_data_construction_sub_types_services_10_1",
                socialAnnex3:
                    "str_concessions_basic_data_construction_sub_types_social_annex_3",
                business:
                    "str_concessions_basic_data_construction_sub_types_business",
            },
            servicesSubTypes: {
                construction723:
                    "str_concessions_basic_data_services_sub_types_construction_7_2_3",
                socialAnnex3:
                    "str_concessions_basic_data_services_sub_types_social_annex_3",
                business:
                    "str_concessions_basic_data_services_sub_types_business",
            },
            objectSection: {
                title: "str_concessions_basic_data_object_section_title",
                places: "str_concessions_basic_data_object_section_places",
                placesHint:
                    "str_concessions_basic_data_object_section_places_hint",
                placesLotFormHint:
                    "str_concessions_basic_data_object_section_places_lot_form_hint",
                addPlace: "str_concessions_basic_data_object_section_add_place",
                removePlace:
                    "str_concessions_basic_data_object_section_remove_place",
                municipality:
                    "str_concessions_basic_data_object_section_municipality",
                settlement:
                    "str_concessions_basic_data_object_section_settlement",
                nutsCode: "str_concessions_basic_data_object_section_nuts_code",
                shortDescription:
                    "str_concessions_basic_data_object_section_short_description",
                concessionTerritory:
                    "str_concessions_basic_data_object_section_concession_territory",
                geoLat: "str_concessions_basic_data_object_section_geo_lat",
                geoLng: "str_concessions_basic_data_object_section_geo_lng",
                searchPlaceholder:
                    "str_concessions_basic_data_object_section_search_placeholder",
                noResults:
                    "str_concessions_basic_data_object_section_no_results",
                mapSearchPlaceholder:
                    "str_concessions_basic_data_object_section_map_search_placeholder",
                mapMissingApiKey:
                    "str_concessions_basic_data_object_section_map_missing_api_key",
            },
            concessionaireSection: {
                title: "str_concessions_basic_data_concessionaire_section_title",
                name: "str_concessions_basic_data_concessionaire_section_name",
                registrationData:
                    "str_concessions_basic_data_concessionaire_section_registration_data",
                nationality:
                    "str_concessions_basic_data_concessionaire_section_nationality",
                isGroup:
                    "str_concessions_basic_data_concessionaire_section_is_group",
                groupMembers:
                    "str_concessions_basic_data_concessionaire_section_group_members",
                groupMemberName:
                    "str_concessions_basic_data_concessionaire_section_group_member_name",
                groupMemberRegistrationData:
                    "str_concessions_basic_data_concessionaire_section_group_member_registration_data",
                addGroupMember:
                    "str_concessions_basic_data_concessionaire_section_add_group_member",
                removeGroupMember:
                    "str_concessions_basic_data_concessionaire_section_remove_group_member",
                groupRepresentative:
                    "str_concessions_basic_data_concessionaire_section_group_representative",
            },
            contractSection: {
                title: "str_concessions_basic_data_contract_section_title",
                contractValueEur:
                    "str_concessions_basic_data_contract_section_contract_value_eur",
                contractSignedOn:
                    "str_concessions_basic_data_contract_section_contract_signed_on",
                contractStartsOn:
                    "str_concessions_basic_data_contract_section_contract_starts_on",
                contractDurationMonths:
                    "str_concessions_basic_data_contract_section_contract_duration_months",
                contractDurationMonthsHint:
                    "str_concessions_basic_data_contract_section_contract_duration_months_hint",
                contractDurationMonthsExtensionHint:
                    "str_concessions_basic_data_contract_section_contract_duration_months_extension_hint",
                contractEndsOn:
                    "str_concessions_basic_data_contract_section_contract_ends_on",
                estimatedValueEur:
                    "str_concessions_basic_data_contract_section_estimated_value_eur",
                investmentProgramAmountEur:
                    "str_concessions_basic_data_contract_section_investment_program_amount_eur",
                minimumConcessionRemunerationEur:
                    "str_concessions_basic_data_contract_section_minimum_concession_remuneration_eur",
                concessionPaymentsEur:
                    "str_concessions_basic_data_contract_section_concession_payments_eur",
            },
            awardDecisionSection: {
                title: "str_concessions_basic_data_award_decision_section_title",
                number: "str_concessions_basic_data_award_decision_section_number",
                date: "str_concessions_basic_data_award_decision_section_date",
                awardedParticipantRank:
                    "str_concessions_basic_data_award_decision_section_awarded_participant_rank",
                awardedParticipantRankFirstRanked:
                    "str_concessions_basic_data_award_decision_section_awarded_participant_rank_first_ranked",
                awardedParticipantRankSecondRanked:
                    "str_concessions_basic_data_award_decision_section_awarded_participant_rank_second_ranked",
                awardedParticipantRankOther:
                    "str_concessions_basic_data_award_decision_section_awarded_participant_rank_other",
                awardedParticipantRankOtherExplanation:
                    "str_concessions_basic_data_award_decision_section_awarded_participant_rank_other_explanation",
            },
            servicesSection: {
                title: "str_concessions_basic_data_services_section_title",
                hint: "str_concessions_basic_data_services_section_hint",
                lotFormHint:
                    "str_concessions_basic_data_services_section_lot_form_hint",
                name: "str_concessions_basic_data_services_section_name",
                cpvCode: "str_concessions_basic_data_services_section_cpv_code",
                priceEur:
                    "str_concessions_basic_data_services_section_price_eur",
                addService:
                    "str_concessions_basic_data_services_section_add_service",
                removeService:
                    "str_concessions_basic_data_services_section_remove_service",
            },
            economicActivitiesSection: {
                title: "str_concessions_basic_data_economic_activities_section_title",
                hint: "str_concessions_basic_data_economic_activities_section_hint",
                lotFormHint:
                    "str_concessions_basic_data_economic_activities_section_lot_form_hint",
                description:
                    "str_concessions_basic_data_economic_activities_section_description",
                addActivity:
                    "str_concessions_basic_data_economic_activities_section_add_activity",
                removeActivity:
                    "str_concessions_basic_data_economic_activities_section_remove_activity",
            },
            euFundingSection: {
                title: "str_concessions_basic_data_eu_funding_section_title",
                euFundedProject:
                    "str_concessions_basic_data_eu_funding_section_eu_funded_project",
                euProjectInformation:
                    "str_concessions_basic_data_eu_funding_section_eu_project_information",
            },
        },
        documents: {
            intro: "str_concessions_documents_intro",
            actions: "str_concessions_documents_actions",
            requiredMissing: "str_concessions_documents_required_missing",
            amendmentRequiredMissing:
                "str_concessions_documents_amendment_required_missing",
            versionCount: "str_concessions_documents_version_count",
            contractSection: {
                title: "str_concessions_documents_contract_section_title",
                empty: "str_concessions_documents_contract_section_empty",
                annexes: "str_concessions_documents_contract_section_annexes",
            },
            otherSection: {
                title: "str_concessions_documents_other_section_title",
                empty: "str_concessions_documents_other_section_empty",
            },
            groups: {
                decisions: "str_concessions_documents_groups_decisions",
                information: "str_concessions_documents_groups_information",
                other: "str_concessions_documents_groups_other",
                termination: "str_concessions_documents_groups_termination",
                amendment: "str_concessions_documents_groups_amendment",
            },
            locked: {
                pendingPublication:
                    "str_concessions_documents_locked_pending_publication",
                pendingLotFormProcessing:
                    "str_concessions_documents_locked_pending_lot_form_processing",
                open: "str_concessions_documents_locked_open",
                terminated: "str_concessions_documents_locked_terminated",
                deleted: "str_concessions_documents_locked_deleted",
            },
            visibility: {
                private: "str_concessions_documents_visibility_private",
            },
            upload: {
                trigger: "str_concessions_documents_upload_trigger",
                title: "str_concessions_documents_upload_title",
                description: "str_concessions_documents_upload_description",
                type: "str_concessions_documents_upload_type",
                typePlaceholder:
                    "str_concessions_documents_upload_type_placeholder",
                documentDescription:
                    "str_concessions_documents_upload_document_description",
                file: "str_concessions_documents_upload_file",
                submit: "str_concessions_documents_upload_submit",
                submitting: "str_concessions_documents_upload_submitting",
                created: "str_concessions_documents_upload_created",
                noTypesAvailable:
                    "str_concessions_documents_upload_no_types_available",
            },
            newVersion: {
                trigger: "str_concessions_documents_new_version_trigger",
                title: "str_concessions_documents_new_version_title",
                description:
                    "str_concessions_documents_new_version_description",
                submit: "str_concessions_documents_new_version_submit",
                added: "str_concessions_documents_new_version_added",
            },
            editDescription: {
                trigger: "str_concessions_documents_edit_description_trigger",
                title: "str_concessions_documents_edit_description_title",
                submit: "str_concessions_documents_edit_description_submit",
                updated: "str_concessions_documents_edit_description_updated",
            },
            versions: {
                trigger: "str_concessions_documents_versions_trigger",
                title: "str_concessions_documents_versions_title",
                active: "str_concessions_documents_versions_active",
                archived: "str_concessions_documents_versions_archived",
                uploadedAt: "str_concessions_documents_versions_uploaded_at",
            },
            download: {
                trigger: "str_concessions_documents_download_trigger",
            },
            delete: {
                trigger: "str_concessions_documents_delete_trigger",
                confirmTitle: "str_concessions_documents_delete_confirm_title",
                confirmDescription:
                    "str_concessions_documents_delete_confirm_description",
                deleted: "str_concessions_documents_delete_deleted",
            },
        },
        management: {
            intro: {
                stage: "str_concessions_management_intro_stage",
                final: "str_concessions_management_intro_final",
                terminatedOn: "str_concessions_management_intro_terminated_on",
            },
            terminate: {
                title: "str_concessions_management_terminate_title",
                blockedByAmendment:
                    "str_concessions_management_terminate_blocked_by_amendment",
                missingDocument:
                    "str_concessions_management_terminate_missing_document",
                ready: "str_concessions_management_terminate_ready",
                button: "str_concessions_management_terminate_button",
                confirmTitle:
                    "str_concessions_management_terminate_confirm_title",
                confirmDescription:
                    "str_concessions_management_terminate_confirm_description",
                confirmAction:
                    "str_concessions_management_terminate_confirm_action",
                terminated: "str_concessions_management_terminate_terminated",
            },
            amendment: {
                title: "str_concessions_management_amendment_title",
                none: "str_concessions_management_amendment_none",
                draft: "str_concessions_management_amendment_draft",
            },
            goToDocuments: "str_concessions_management_go_to_documents",
            pointerTerminate: "str_concessions_management_pointer_terminate",
            pointerLink: "str_concessions_management_pointer_link",
        },
        subcontracting: {
            title: "str_concessions_subcontracting_title",
            info: {
                title: "str_concessions_subcontracting_info_title",
                conditionsLabel:
                    "str_concessions_subcontracting_info_conditions_label",
                participantDeclaredLabel:
                    "str_concessions_subcontracting_info_participant_declared_label",
                applicationSpecifiesLabel:
                    "str_concessions_subcontracting_info_application_specifies_label",
                sharePercentageLabel:
                    "str_concessions_subcontracting_info_share_percentage_label",
                save: "str_concessions_subcontracting_info_save",
                saved: "str_concessions_subcontracting_info_saved",
            },
            activities: {
                heading: "str_concessions_subcontracting_activities_heading",
                add: "str_concessions_subcontracting_activities_add",
                value: "str_concessions_subcontracting_activities_value",
                remove: "str_concessions_subcontracting_activities_remove",
            },
            deleteWarning: {
                title: "str_concessions_subcontracting_delete_warning_title",
                description:
                    "str_concessions_subcontracting_delete_warning_description",
                confirm:
                    "str_concessions_subcontracting_delete_warning_confirm",
            },
            contracts: {
                title: "str_concessions_subcontracting_contracts_title",
                addContract:
                    "str_concessions_subcontracting_contracts_add_contract",
                empty: "str_concessions_subcontracting_contracts_empty",
                contractNumber:
                    "str_concessions_subcontracting_contracts_contract_number",
                registrationNumber:
                    "str_concessions_subcontracting_contracts_registration_number",
                effectiveDate:
                    "str_concessions_subcontracting_contracts_effective_date",
                totalSubcontractors:
                    "str_concessions_subcontracting_contracts_total_subcontractors",
                activeSubcontractors:
                    "str_concessions_subcontracting_contracts_active_subcontractors",
            },
            contractStatus: {
                pendingEffective:
                    "str_concessions_subcontracting_contract_status_pending_effective",
                active: "str_concessions_subcontracting_contract_status_active",
                activePendingTermination:
                    "str_concessions_subcontracting_contract_status_active_pending_termination",
                fulfilled:
                    "str_concessions_subcontracting_contract_status_fulfilled",
                expired:
                    "str_concessions_subcontracting_contract_status_expired",
                terminated:
                    "str_concessions_subcontracting_contract_status_terminated",
            },
            contractForm: {
                newTitle:
                    "str_concessions_subcontracting_contract_form_new_title",
                editTitle:
                    "str_concessions_subcontracting_contract_form_edit_title",
                backToList:
                    "str_concessions_subcontracting_contract_form_back_to_list",
                statusLabel:
                    "str_concessions_subcontracting_contract_form_status_label",
                contractNumberLabel:
                    "str_concessions_subcontracting_contract_form_contract_number_label",
                signedDateLabel:
                    "str_concessions_subcontracting_contract_form_signed_date_label",
                providedToConcedentDateLabel:
                    "str_concessions_subcontracting_contract_form_provided_to_concedent_date_label",
                effectiveDateLabel:
                    "str_concessions_subcontracting_contract_form_effective_date_label",
                termLabel:
                    "str_concessions_subcontracting_contract_form_term_label",
                activitiesLabel:
                    "str_concessions_subcontracting_contract_form_activities_label",
                noActivitiesPlaceholder:
                    "str_concessions_subcontracting_contract_form_no_activities_placeholder",
                noActivitiesDescription:
                    "str_concessions_subcontracting_contract_form_no_activities_description",
                subcontractorLegend:
                    "str_concessions_subcontracting_contract_form_subcontractor_legend",
                subcontractorNameLabel:
                    "str_concessions_subcontracting_contract_form_subcontractor_name_label",
                subcontractorCountryLabel:
                    "str_concessions_subcontracting_contract_form_subcontractor_country_label",
                subcontractorRegisterLabel:
                    "str_concessions_subcontracting_contract_form_subcontractor_register_label",
                subcontractorRegistrationNumberLabel:
                    "str_concessions_subcontracting_contract_form_subcontractor_registration_number_label",
                subcontractorNamedInApplicationLabel:
                    "str_concessions_subcontracting_contract_form_subcontractor_named_in_application_label",
                save: "str_concessions_subcontracting_contract_form_save",
                created: "str_concessions_subcontracting_contract_form_created",
                updated: "str_concessions_subcontracting_contract_form_updated",
                noCountry:
                    "str_concessions_subcontracting_contract_form_no_country",
            },
        },
        amendment: {
            banner: "str_concessions_amendment_banner",
            lotFormBanner: "str_concessions_amendment_lot_form_banner",
            actions: "str_concessions_amendment_actions",
            create: "str_concessions_amendment_create",
            creating: "str_concessions_amendment_creating",
            created: "str_concessions_amendment_created",
            goTo: "str_concessions_amendment_go_to",
            goToOriginal: "str_concessions_amendment_go_to_original",
            applying: "str_concessions_amendment_applying",
            discard: "str_concessions_amendment_discard",
            discarding: "str_concessions_amendment_discarding",
            discarded: "str_concessions_amendment_discarded",
            discardConfirmTitle:
                "str_concessions_amendment_discard_confirm_title",
            discardConfirmDescription:
                "str_concessions_amendment_discard_confirm_description",
        },
        delete: {
            action: "str_concessions_delete_action",
            deleting: "str_concessions_delete_deleting",
            deleted: "str_concessions_delete_deleted",
            confirmTitle: "str_concessions_delete_confirm_title",
            confirmDescription: "str_concessions_delete_confirm_description",
        },
        executionInfo: {
            navLabel: "str_concessions_execution_info_nav_label",
            title: "str_concessions_execution_info_title",
            formTitle: "str_concessions_execution_info_form_title",
            documentTitle: "str_concessions_execution_info_document_title",
            nav: {
                formTitle: "str_concessions_execution_info_nav_form_title",
            },
            list: {
                reportingYear:
                    "str_concessions_execution_info_list_reporting_year",
                status: "str_concessions_execution_info_list_status",
                createdAt: "str_concessions_execution_info_list_created_at",
                publishedAt: "str_concessions_execution_info_list_published_at",
                actions: "str_concessions_execution_info_list_actions",
                empty: "str_concessions_execution_info_list_empty",
            },
            create: {
                button: "str_concessions_execution_info_create_button",
                dialogTitle:
                    "str_concessions_execution_info_create_dialog_title",
                yearLabel: "str_concessions_execution_info_create_year_label",
                yearHelp: "str_concessions_execution_info_create_year_help",
                submit: "str_concessions_execution_info_create_submit",
                submitting: "str_concessions_execution_info_create_submitting",
                cancel: "str_concessions_execution_info_create_cancel",
                created: "str_concessions_execution_info_create_created",
            },
            actions: {
                open: "str_concessions_execution_info_actions_open",
                publication:
                    "str_concessions_execution_info_actions_publication",
                downloadPdf:
                    "str_concessions_execution_info_actions_download_pdf",
                delete: "str_concessions_execution_info_actions_delete",
            },
            deleteConfirm: {
                title: "str_concessions_execution_info_delete_confirm_title",
                body: "str_concessions_execution_info_delete_confirm_body",
                confirm: "str_concessions_execution_info_delete_confirm",
                deleting: "str_concessions_execution_info_delete_deleting",
                deleted: "str_concessions_execution_info_delete_deleted",
            },
            statuses: {
                readyToSubmit:
                    "str_concessions_execution_info_statuses_ready_to_submit",
                submitting:
                    "str_concessions_execution_info_statuses_submitting",
                submitted: "str_concessions_execution_info_statuses_submitted",
            },
            publication: {
                title: "str_concessions_execution_info_publication_title",
                validating:
                    "str_concessions_execution_info_publication_validating",
                ready: "str_concessions_execution_info_publication_ready",
                invalid: "str_concessions_execution_info_publication_invalid",
                errorsHeading:
                    "str_concessions_execution_info_publication_errors_heading",
                goToSection:
                    "str_concessions_execution_info_publication_go_to_section",
                validateButton:
                    "str_concessions_execution_info_publication_validate_button",
                publishButton:
                    "str_concessions_execution_info_publication_publish_button",
                publishing:
                    "str_concessions_execution_info_publication_publishing",
                confirmTitle:
                    "str_concessions_execution_info_publication_confirm_title",
                confirmDescription:
                    "str_concessions_execution_info_publication_confirm_description",
                published:
                    "str_concessions_execution_info_publication_published",
                publishedToast:
                    "str_concessions_execution_info_publication_published_toast",
                exportButton:
                    "str_concessions_execution_info_publication_export_button",
            },
            errors: {
                notFound: "str_concessions_execution_info_errors_not_found",
                concessionNotOpen:
                    "str_concessions_execution_info_errors_concession_not_open",
                yearInvalid:
                    "str_concessions_execution_info_errors_year_invalid",
                yearInFuture:
                    "str_concessions_execution_info_errors_year_in_future",
                yearBeforeContract:
                    "str_concessions_execution_info_errors_year_before_contract",
                notReady: "str_concessions_execution_info_errors_not_ready",
                alreadyPublished:
                    "str_concessions_execution_info_errors_already_published",
            },
        },
        terminationInfo: {
            navLabel: "str_concessions_termination_info_nav_label",
            title: "str_concessions_termination_info_title",
            empty: {
                description:
                    "str_concessions_termination_info_empty_description",
                create: "str_concessions_termination_info_empty_create",
                creating: "str_concessions_termination_info_empty_creating",
                created: "str_concessions_termination_info_empty_created",
            },
            tabs: {
                data: "str_concessions_termination_info_tabs_data",
                documents: "str_concessions_termination_info_tabs_documents",
            },
            statuses: {
                draft: "str_concessions_termination_info_statuses_draft",
                readyForDownload:
                    "str_concessions_termination_info_statuses_ready_for_download",
                readyForSign:
                    "str_concessions_termination_info_statuses_ready_for_sign",
                signed: "str_concessions_termination_info_statuses_signed",
                published:
                    "str_concessions_termination_info_statuses_published",
            },
            sections: {
                concessionZpb:
                    "str_concessions_termination_info_sections_concession_zpb",
                concessionZuchk:
                    "str_concessions_termination_info_sections_concession_zuchk",
                contract: "str_concessions_termination_info_sections_contract",
                object: "str_concessions_termination_info_sections_object",
                terminationZpb:
                    "str_concessions_termination_info_sections_termination_zpb",
                terminationZuchk:
                    "str_concessions_termination_info_sections_termination_zuchk",
                legalBasis:
                    "str_concessions_termination_info_sections_legal_basis",
                handover: "str_concessions_termination_info_sections_handover",
                signatory:
                    "str_concessions_termination_info_sections_signatory",
            },
            fields: {
                concessionName:
                    "str_concessions_termination_info_fields_concession_name",
                contractSignedOn:
                    "str_concessions_termination_info_fields_contract_signed_on",
                contractStartsOn:
                    "str_concessions_termination_info_fields_contract_starts_on",
                concessionaireName:
                    "str_concessions_termination_info_fields_concessionaire_name",
                concessionaireRegistration:
                    "str_concessions_termination_info_fields_concessionaire_registration",
                signatureTitle:
                    "str_concessions_termination_info_fields_signature_title",
                depositHint:
                    "str_concessions_termination_info_fields_deposit_hint",
                depositName:
                    "str_concessions_termination_info_fields_deposit_name",
                depositSections:
                    "str_concessions_termination_info_fields_deposit_sections",
                depositSectionsHint:
                    "str_concessions_termination_info_fields_deposit_sections_hint",
                resourceType:
                    "str_concessions_termination_info_fields_resource_type",
                terminationDate:
                    "str_concessions_termination_info_fields_termination_date",
                actName: "str_concessions_termination_info_fields_act_name",
                actNumber: "str_concessions_termination_info_fields_act_number",
                actDate: "str_concessions_termination_info_fields_act_date",
                otherContractualBasis:
                    "str_concessions_termination_info_fields_other_contractual_basis",
                stateEnterpriseOtherCondition:
                    "str_concessions_termination_info_fields_state_enterprise_other_condition",
                otherBasis:
                    "str_concessions_termination_info_fields_other_basis",
                breachingParty:
                    "str_concessions_termination_info_fields_breaching_party",
                otherLegalBasis:
                    "str_concessions_termination_info_fields_other_legal_basis",
                objectAcceptanceDate:
                    "str_concessions_termination_info_fields_object_acceptance_date",
                handoverProtocolNumber:
                    "str_concessions_termination_info_fields_handover_protocol_number",
                handoverProtocolDate:
                    "str_concessions_termination_info_fields_handover_protocol_date",
                additionalInformation:
                    "str_concessions_termination_info_fields_additional_information",
                signatoryName:
                    "str_concessions_termination_info_fields_signatory_name",
            },
            legalBasis: {
                zpb: {
                    termExpiration:
                        "str_concessions_termination_info_legal_basis_zpb_term_expiration",
                    objectiveImpossibility:
                        "str_concessions_termination_info_legal_basis_zpb_objective_impossibility",
                    insolvency:
                        "str_concessions_termination_info_legal_basis_zpb_insolvency",
                    mutualAgreement:
                        "str_concessions_termination_info_legal_basis_zpb_mutual_agreement",
                    courtArbitrationDecision:
                        "str_concessions_termination_info_legal_basis_zpb_court_arbitration_decision",
                    miningNotStarted:
                        "str_concessions_termination_info_legal_basis_zpb_mining_not_started",
                    otherContractualGround:
                        "str_concessions_termination_info_legal_basis_zpb_other_contractual_ground",
                    concessionaireTerminated:
                        "str_concessions_termination_info_legal_basis_zpb_concessionaire_terminated",
                    stateEnterpriseTerminated:
                        "str_concessions_termination_info_legal_basis_zpb_state_enterprise_terminated",
                    stateEnterpriseProhibitionBreach:
                        "str_concessions_termination_info_legal_basis_zpb_state_enterprise_prohibition_breach",
                    stateEnterpriseOtherCondition:
                        "str_concessions_termination_info_legal_basis_zpb_state_enterprise_other_condition",
                    suspensionCauseNotRemoved:
                        "str_concessions_termination_info_legal_basis_zpb_suspension_cause_not_removed",
                    publicSafetyRisk:
                        "str_concessions_termination_info_legal_basis_zpb_public_safety_risk",
                    environmentalRequirementsBreach:
                        "str_concessions_termination_info_legal_basis_zpb_environmental_requirements_breach",
                    other: "str_concessions_termination_info_legal_basis_zpb_other",
                },
                zuchk: {
                    termExpiration:
                        "str_concessions_termination_info_legal_basis_zuchk_term_expiration",
                    exclusionAtSigning:
                        "str_concessions_termination_info_legal_basis_zuchk_exclusion_at_signing",
                    objectDestroyed:
                        "str_concessions_termination_info_legal_basis_zuchk_object_destroyed",
                    companyTerminated:
                        "str_concessions_termination_info_legal_basis_zuchk_company_terminated",
                    insolvency:
                        "str_concessions_termination_info_legal_basis_zuchk_insolvency",
                    courtTermination:
                        "str_concessions_termination_info_legal_basis_zuchk_court_termination",
                    publicSafetyRisk:
                        "str_concessions_termination_info_legal_basis_zuchk_public_safety_risk",
                    exclusionNotReported:
                        "str_concessions_termination_info_legal_basis_zuchk_exclusion_not_reported",
                    exclusionMeasuresNotTaken:
                        "str_concessions_termination_info_legal_basis_zuchk_exclusion_measures_not_taken",
                    restructuringWithoutConsent:
                        "str_concessions_termination_info_legal_basis_zuchk_restructuring_without_consent",
                    restructuringConsentRefused:
                        "str_concessions_termination_info_legal_basis_zuchk_restructuring_consent_refused",
                    mutualAgreement:
                        "str_concessions_termination_info_legal_basis_zuchk_mutual_agreement",
                    contractBreach:
                        "str_concessions_termination_info_legal_basis_zuchk_contract_breach",
                    otherLegalGround:
                        "str_concessions_termination_info_legal_basis_zuchk_other_legal_ground",
                    otherContractualGround:
                        "str_concessions_termination_info_legal_basis_zuchk_other_contractual_ground",
                    contractInvalid:
                        "str_concessions_termination_info_legal_basis_zuchk_contract_invalid",
                },
            },
            breachingParties: {
                concessionaire:
                    "str_concessions_termination_info_breaching_parties_concessionaire",
                grantor:
                    "str_concessions_termination_info_breaching_parties_grantor",
            },
            save: "str_concessions_termination_info_save",
            saving: "str_concessions_termination_info_saving",
            saved: "str_concessions_termination_info_saved",
            documents: {
                versionsTitle:
                    "str_concessions_termination_info_documents_versions_title",
                signingTitle:
                    "str_concessions_termination_info_documents_signing_title",
                signingHint:
                    "str_concessions_termination_info_documents_signing_hint",
                signingLocked:
                    "str_concessions_termination_info_documents_signing_locked",
                signedDocument:
                    "str_concessions_termination_info_documents_signed_document",
                attaching:
                    "str_concessions_termination_info_documents_attaching",
                attached: "str_concessions_termination_info_documents_attached",
                replace: "str_concessions_termination_info_documents_replace",
                signedDocumentActions:
                    "str_concessions_termination_info_documents_signed_document_actions",
                cancelReplace:
                    "str_concessions_termination_info_documents_cancel_replace",
                remove: "str_concessions_termination_info_documents_remove",
                removing: "str_concessions_termination_info_documents_removing",
                removed: "str_concessions_termination_info_documents_removed",
                removeConfirmTitle:
                    "str_concessions_termination_info_documents_remove_confirm_title",
                removeConfirmDescription:
                    "str_concessions_termination_info_documents_remove_confirm_description",
                downloadSigned:
                    "str_concessions_termination_info_documents_download_signed",
                publish: "str_concessions_termination_info_documents_publish",
                publishing:
                    "str_concessions_termination_info_documents_publishing",
                published:
                    "str_concessions_termination_info_documents_published",
                publishConfirmTitle:
                    "str_concessions_termination_info_documents_publish_confirm_title",
                publishConfirmDescription:
                    "str_concessions_termination_info_documents_publish_confirm_description",
                publishedAt:
                    "str_concessions_termination_info_documents_published_at",
            },
            delete: {
                action: "str_concessions_termination_info_delete_action",
                deleting: "str_concessions_termination_info_delete_deleting",
                deleted: "str_concessions_termination_info_delete_deleted",
                confirmTitle:
                    "str_concessions_termination_info_delete_confirm_title",
                confirmDescription:
                    "str_concessions_termination_info_delete_confirm_description",
            },
        },
        errors: {
            notFound: "str_concessions_errors_not_found",
            notInDraftStatus: "str_concessions_errors_not_in_draft_status",
            notInOpenStatus: "str_concessions_errors_not_in_open_status",
            invalidStatusTransition:
                "str_concessions_errors_invalid_status_transition",
            manualCreationLawUnsupported:
                "str_concessions_errors_manual_creation_law_unsupported",
            manualCreationLawUnavailableForMunicipalConcedent:
                "str_concessions_errors_manual_creation_law_unavailable_for_municipal_concedent",
            subjectTypeNotEditable:
                "str_concessions_errors_subject_type_not_editable",
            settlementNotInMunicipality:
                "str_concessions_errors_settlement_not_in_municipality",
            concessionaireGroupMembersRequired:
                "str_concessions_errors_concessionaire_group_members_required",
            concessionaireGroupDataMustBeEmpty:
                "str_concessions_errors_concessionaire_group_data_must_be_empty",
            euProjectInformationMustBeEmpty:
                "str_concessions_errors_eu_project_information_must_be_empty",
            publicationNumberGrantorTypeUnsupported:
                "str_concessions_errors_publication_number_grantor_type_unsupported",
            publicationNumberSubjectTypeUnsupported:
                "str_concessions_errors_publication_number_subject_type_unsupported",
            publicationNumberSequenceMissing:
                "str_concessions_errors_publication_number_sequence_missing",
            publicationFormNotReadyToSubmit:
                "str_concessions_errors_publication_form_not_ready_to_submit",
            europeanThresholdMissing:
                "str_concessions_errors_european_threshold_missing",
            documentTypeNotApplicableForLaw:
                "str_concessions_errors_document_type_not_applicable_for_law",
            documentDeleted: "str_concessions_errors_document_deleted",
            documentAlreadyDeleted:
                "str_concessions_errors_document_already_deleted",
            documentEntryNotFound:
                "str_concessions_errors_document_entry_not_found",
            documentAlreadyAmendmentCopy:
                "str_concessions_errors_document_already_amendment_copy",
            documentEntryAlreadyAmendmentCopy:
                "str_concessions_errors_document_entry_already_amendment_copy",
            documentRequiredTypeMissing:
                "str_concessions_errors_document_required_type_missing",
            documentNotFound: "str_concessions_errors_document_not_found",
            documentLastRequiredCannotBeDeleted:
                "str_concessions_errors_document_last_required_cannot_be_deleted",
            stateGazetteIssueDateInFuture:
                "str_concessions_errors_state_gazette_issue_date_in_future",
            publicationNotAwaitingConfirmation:
                "str_concessions_errors_publication_not_awaiting_confirmation",
            stateGazetteIssueNotPending:
                "str_concessions_errors_state_gazette_issue_not_pending",
            terminationDocumentRequired:
                "str_concessions_errors_termination_document_required",
            concessionNotTerminable:
                "str_concessions_errors_concession_not_terminable",
            amendmentRequiresOpenStatus:
                "str_concessions_errors_amendment_requires_open_status",
            concessionAlreadyAmendment:
                "str_concessions_errors_concession_already_amendment",
            contractTermExtensionExceeded:
                "str_concessions_errors_contract_term_extension_exceeded",
            amendmentAlreadyExists:
                "str_concessions_errors_amendment_already_exists",
            notAnAmendment: "str_concessions_errors_not_an_amendment",
            specialLawConcessionRequiresDedicatedUpdate:
                "str_concessions_errors_special_law_concession_requires_dedicated_update",
            amendmentCannotHaveAwardNotice:
                "str_concessions_errors_amendment_cannot_have_award_notice",
            amendmentCannotGoLive:
                "str_concessions_errors_amendment_cannot_go_live",
            amendmentDiscardRequiresDraft:
                "str_concessions_errors_amendment_discard_requires_draft",
            amendmentCannotBeDeleted:
                "str_concessions_errors_amendment_cannot_be_deleted",
            procedureConcessionCannotBeDeleted:
                "str_concessions_errors_procedure_concession_cannot_be_deleted",
            amendmentOriginalTerminated:
                "str_concessions_errors_amendment_original_terminated",
            amendmentOriginalChangedDuringApply:
                "str_concessions_errors_amendment_original_changed_during_apply",
            concessionDocumentsLockedByAmendment:
                "str_concessions_errors_concession_documents_locked_by_amendment",
            concessionNotTerminableWithAmendment:
                "str_concessions_errors_concession_not_terminable_with_amendment",
            amendmentDocumentRequiredTypeMissing:
                "str_concessions_errors_amendment_document_required_type_missing",
            amendmentModificationGroundMissing:
                "str_concessions_errors_amendment_modification_ground_missing",
            amendmentModificationGroundNotApplicable:
                "str_concessions_errors_amendment_modification_ground_not_applicable",
            amendmentNoticeNotDeletable:
                "str_concessions_errors_amendment_notice_not_deletable",
            lotFormAmendmentNotDeletable:
                "str_concessions_errors_lot_form_amendment_not_deletable",
            awardNoticeRegimeChoiceMissing:
                "str_concessions_errors_award_notice_regime_choice_missing",
            awardNoticeRegimeNotApplicable:
                "str_concessions_errors_award_notice_regime_not_applicable",
            subjectLockedByAwardNotice:
                "str_concessions_errors_subject_locked_by_award_notice",
            awardNoticeNotDeletable:
                "str_concessions_errors_award_notice_not_deletable",
            corrigendumRequiresPublishedNotice:
                "str_concessions_errors_corrigendum_requires_published_notice",
            corrigendumRequiresNoticeIdentity:
                "str_concessions_errors_corrigendum_requires_notice_identity",
            corrigendumNotSupportedForNotice:
                "str_concessions_errors_corrigendum_not_supported_for_notice",
            subcontractingActivityNotFound:
                "str_concessions_errors_subcontracting_activity_not_found",
            subcontractingContractNotFound:
                "str_concessions_errors_subcontracting_contract_not_found",
            subcontractingContractActivityReferenceInvalid:
                "str_concessions_errors_subcontracting_contract_activity_reference_invalid",
            subcontractingContractProvidedDateBeforeSignedDate:
                "str_concessions_errors_subcontracting_contract_provided_date_before_signed_date",
            subcontractingContractEffectiveDateBeforeProvidedDate:
                "str_concessions_errors_subcontracting_contract_effective_date_before_provided_date",
            concessionTerminationInfoNotAvailable:
                "str_concessions_errors_concession_termination_info_not_available",
            concessionTerminationInfoAlreadyExists:
                "str_concessions_errors_concession_termination_info_already_exists",
            concessionTerminationInfoNotEditable:
                "str_concessions_errors_concession_termination_info_not_editable",
            concessionTerminationInfoNotReadyForDownload:
                "str_concessions_errors_concession_termination_info_not_ready_for_download",
            concessionTerminationInfoSignedDocumentAttached:
                "str_concessions_errors_concession_termination_info_signed_document_attached",
            concessionTerminationInfoNotReadyForSign:
                "str_concessions_errors_concession_termination_info_not_ready_for_sign",
            concessionTerminationInfoNotSigned:
                "str_concessions_errors_concession_termination_info_not_signed",
            concessionTerminationInfoNotDeletable:
                "str_concessions_errors_concession_termination_info_not_deletable",
            terminationDateBeforeContractSigning:
                "str_concessions_errors_termination_date_before_contract_signing",
            terminationActDateBeforeContractSigning:
                "str_concessions_errors_termination_act_date_before_contract_signing",
            signedTerminationInfoFileInvalidType:
                "str_concessions_errors_signed_termination_info_file_invalid_type",
            signedTerminationInfoFileTooLarge:
                "str_concessions_errors_signed_termination_info_file_too_large",
        },
        publication: {
            empty: "str_concessions_publication_empty",
            migratedNoticeInDocuments:
                "str_concessions_publication_migrated_notice_in_documents",
            create: "str_concessions_publication_create",
            creating: "str_concessions_publication_creating",
            created: "str_concessions_publication_created",
            validate: "str_concessions_publication_validate",
            validating: "str_concessions_publication_validating",
            valid: "str_concessions_publication_valid",
            invalid: "str_concessions_publication_invalid",
            formNotAvailable: "str_concessions_publication_form_not_available",
            formNames: {
                tedCan32: "str_concessions_publication_form_names_ted_can32",
                tedCanSocial35:
                    "str_concessions_publication_form_names_ted_can_social35",
                tedCanModif40:
                    "str_concessions_publication_form_names_ted_can_modif40",
                bgAwardNotice:
                    "str_concessions_publication_form_names_bg_award_notice",
                bgAmendmentNotice:
                    "str_concessions_publication_form_names_bg_amendment_notice",
                zpbOpenConcessionLot:
                    "str_concessions_publication_form_names_zpb_open_concession_lot",
                zvOpenConcessionLot:
                    "str_concessions_publication_form_names_zv_open_concession_lot",
                zkAnnex4OpenConcessionLot:
                    "str_concessions_publication_form_names_zk_annex4_open_concession_lot",
                lotFormAmendment:
                    "str_concessions_publication_form_names_lot_form_amendment",
            },
            lotForm: {
                empty: "str_concessions_publication_lot_form_empty",
                create: "str_concessions_publication_lot_form_create",
                creating: "str_concessions_publication_lot_form_creating",
                created: "str_concessions_publication_lot_form_created",
                notAvailable:
                    "str_concessions_publication_lot_form_not_available",
                createAmendment:
                    "str_concessions_publication_lot_form_create_amendment",
                amendmentCreated:
                    "str_concessions_publication_lot_form_amendment_created",
                amendmentNotAvailable:
                    "str_concessions_publication_lot_form_amendment_not_available",
                open: "str_concessions_publication_lot_form_open",
                view: "str_concessions_publication_lot_form_view",
                valid: "str_concessions_publication_lot_form_valid",
                invalid: "str_concessions_publication_lot_form_invalid",
                actions: "str_concessions_publication_lot_form_actions",
                finalizedAt:
                    "str_concessions_publication_lot_form_finalized_at",
                amendsForm: "str_concessions_publication_lot_form_amends_form",
                createWithNotice:
                    "str_concessions_publication_lot_form_create_with_notice",
                createdWithNotice:
                    "str_concessions_publication_lot_form_created_with_notice",
                deleteForm: "str_concessions_publication_lot_form_delete_form",
                deleteFormTitle:
                    "str_concessions_publication_lot_form_delete_form_title",
                deleteFormDescription:
                    "str_concessions_publication_lot_form_delete_form_description",
                deletingForm:
                    "str_concessions_publication_lot_form_deleting_form",
                deleteFormDone:
                    "str_concessions_publication_lot_form_delete_form_done",
                amendmentPublishing: {
                    intro: "str_concessions_publication_lot_form_amendment_publishing_intro",
                    formNotValidated:
                        "str_concessions_publication_lot_form_amendment_publishing_form_not_validated",
                    formValidated:
                        "str_concessions_publication_lot_form_amendment_publishing_form_validated",
                    awaitingDescription:
                        "str_concessions_publication_lot_form_amendment_publishing_awaiting_description",
                    publishedDescription:
                        "str_concessions_publication_lot_form_amendment_publishing_published_description",
                    mergeNoticeDescription:
                        "str_concessions_publication_lot_form_amendment_publishing_merge_notice_description",
                },
                deleteAmendmentTitle:
                    "str_concessions_publication_lot_form_delete_amendment_title",
                deleteAmendmentDescription:
                    "str_concessions_publication_lot_form_delete_amendment_description",
                deleteAmendmentDone:
                    "str_concessions_publication_lot_form_delete_amendment_done",
            },
            finalizeForm: {
                intro: "str_concessions_publication_finalize_form_intro",
                finalize: "str_concessions_publication_finalize_form_finalize",
                finalizing:
                    "str_concessions_publication_finalize_form_finalizing",
                finalized:
                    "str_concessions_publication_finalize_form_finalized",
                confirmTitle:
                    "str_concessions_publication_finalize_form_confirm_title",
                confirmDescription:
                    "str_concessions_publication_finalize_form_confirm_description",
                formNotValidated:
                    "str_concessions_publication_finalize_form_form_not_validated",
                formValidated:
                    "str_concessions_publication_finalize_form_form_validated",
                awaitingTitle:
                    "str_concessions_publication_finalize_form_awaiting_title",
                awaitingDescription:
                    "str_concessions_publication_finalize_form_awaiting_description",
                finalizedTitle:
                    "str_concessions_publication_finalize_form_finalized_title",
                finalizedDescription:
                    "str_concessions_publication_finalize_form_finalized_description",
            },
            stateGazette: {
                title: "str_concessions_publication_state_gazette_title",
                description:
                    "str_concessions_publication_state_gazette_description",
                amendmentDescription:
                    "str_concessions_publication_state_gazette_amendment_description",
                awaitingSubmission:
                    "str_concessions_publication_state_gazette_awaiting_submission",
                issueNumber:
                    "str_concessions_publication_state_gazette_issue_number",
                issueDate:
                    "str_concessions_publication_state_gazette_issue_date",
                confirm: "str_concessions_publication_state_gazette_confirm",
                confirming:
                    "str_concessions_publication_state_gazette_confirming",
                confirmed:
                    "str_concessions_publication_state_gazette_confirmed",
                withdraw: "str_concessions_publication_state_gazette_withdraw",
                withdrawing:
                    "str_concessions_publication_state_gazette_withdrawing",
                withdrawn:
                    "str_concessions_publication_state_gazette_withdrawn",
                awaitingBadge:
                    "str_concessions_publication_state_gazette_awaiting_badge",
                publishedIn:
                    "str_concessions_publication_state_gazette_published_in",
                issueSummary:
                    "str_concessions_publication_state_gazette_issue_summary",
                publishWithoutIssue:
                    "str_concessions_publication_state_gazette_publish_without_issue",
                publishingWithoutIssue:
                    "str_concessions_publication_state_gazette_publishing_without_issue",
                publishWithoutIssueTitle:
                    "str_concessions_publication_state_gazette_publish_without_issue_title",
                publishWithoutIssueDescription:
                    "str_concessions_publication_state_gazette_publish_without_issue_description",
                publishWithoutIssueAmendmentDescription:
                    "str_concessions_publication_state_gazette_publish_without_issue_amendment_description",
                publishedWithoutIssue:
                    "str_concessions_publication_state_gazette_published_without_issue",
                publishedAmendmentWithoutIssue:
                    "str_concessions_publication_state_gazette_published_amendment_without_issue",
                deferredTitle:
                    "str_concessions_publication_state_gazette_deferred_title",
                deferredTitleWithNumber:
                    "str_concessions_publication_state_gazette_deferred_title_with_number",
                deferredDescription:
                    "str_concessions_publication_state_gazette_deferred_description",
                deferredAmendmentDescription:
                    "str_concessions_publication_state_gazette_deferred_amendment_description",
                record: "str_concessions_publication_state_gazette_record",
                recording:
                    "str_concessions_publication_state_gazette_recording",
                recorded: "str_concessions_publication_state_gazette_recorded",
            },
            amendmentPublishing: {
                intro: "str_concessions_publication_amendment_publishing_intro",
                noticeStep:
                    "str_concessions_publication_amendment_publishing_notice_step",
                publish:
                    "str_concessions_publication_amendment_publishing_publish",
                publishing:
                    "str_concessions_publication_amendment_publishing_publishing",
                published:
                    "str_concessions_publication_amendment_publishing_published",
                submittedAwaitingGazette:
                    "str_concessions_publication_amendment_publishing_submitted_awaiting_gazette",
                confirmTitle:
                    "str_concessions_publication_amendment_publishing_confirm_title",
                confirmDescription:
                    "str_concessions_publication_amendment_publishing_confirm_description",
                blockedTitle:
                    "str_concessions_publication_amendment_publishing_blocked_title",
                blockedDescription:
                    "str_concessions_publication_amendment_publishing_blocked_description",
                formNotValidated:
                    "str_concessions_publication_amendment_publishing_form_not_validated",
                formValidated:
                    "str_concessions_publication_amendment_publishing_form_validated",
                awaitingTitle:
                    "str_concessions_publication_amendment_publishing_awaiting_title",
                awaitingTedDescription:
                    "str_concessions_publication_amendment_publishing_awaiting_ted_description",
                awaitingRegistryDescription:
                    "str_concessions_publication_amendment_publishing_awaiting_registry_description",
                publishedTitle:
                    "str_concessions_publication_amendment_publishing_published_title",
                publishedTedDescription:
                    "str_concessions_publication_amendment_publishing_published_ted_description",
                publishedRegistryDescription:
                    "str_concessions_publication_amendment_publishing_published_registry_description",
                tedDestinationDescription:
                    "str_concessions_publication_amendment_publishing_ted_destination_description",
                registryDestinationDescription:
                    "str_concessions_publication_amendment_publishing_registry_destination_description",
                mergeNotice: {
                    title: "str_concessions_publication_amendment_publishing_merge_notice_title",
                    description:
                        "str_concessions_publication_amendment_publishing_merge_notice_description",
                    waitHint:
                        "str_concessions_publication_amendment_publishing_merge_notice_wait_hint",
                    close: "str_concessions_publication_amendment_publishing_merge_notice_close",
                },
            },
            createAmendmentNotice:
                "str_concessions_publication_create_amendment_notice",
            creatingAmendmentNotice:
                "str_concessions_publication_creating_amendment_notice",
            amendmentNoticeCreated:
                "str_concessions_publication_amendment_notice_created",
            amendmentNoticeNotAvailable:
                "str_concessions_publication_amendment_notice_not_available",
            amendmentGround: {
                title: "str_concessions_publication_amendment_ground_title",
                explanation:
                    "str_concessions_publication_amendment_ground_explanation",
                label: "str_concessions_publication_amendment_ground_label",
                confirm: "str_concessions_publication_amendment_ground_confirm",
                officialJournalForm:
                    "str_concessions_publication_amendment_ground_official_journal_form",
                nationalForm:
                    "str_concessions_publication_amendment_ground_national_form",
                lotFormWithOfficialJournalForm:
                    "str_concessions_publication_amendment_ground_lot_form_with_official_journal_form",
                lotFormOnly:
                    "str_concessions_publication_amendment_ground_lot_form_only",
                grounds: {
                    additionalWorksServices:
                        "str_concessions_publication_amendment_ground_grounds_additional_works_services",
                    unforeseenCircumstances:
                        "str_concessions_publication_amendment_ground_grounds_unforeseen_circumstances",
                    reviewClause:
                        "str_concessions_publication_amendment_ground_grounds_review_clause",
                    nonSubstantial:
                        "str_concessions_publication_amendment_ground_grounds_non_substantial",
                    deMinimis:
                        "str_concessions_publication_amendment_ground_grounds_de_minimis",
                    concessionaireReplacement:
                        "str_concessions_publication_amendment_ground_grounds_concessionaire_replacement",
                },
            },
            deleteAmendmentNotice:
                "str_concessions_publication_delete_amendment_notice",
            deleteAmendmentNoticeTitle:
                "str_concessions_publication_delete_amendment_notice_title",
            deleteAmendmentNoticeDescription:
                "str_concessions_publication_delete_amendment_notice_description",
            deletingAmendmentNotice:
                "str_concessions_publication_deleting_amendment_notice",
            deleteAmendmentNoticeDone:
                "str_concessions_publication_delete_amendment_notice_done",
            regimeChoice: {
                title: "str_concessions_publication_regime_choice_title",
                explanation:
                    "str_concessions_publication_regime_choice_explanation",
                warning: "str_concessions_publication_regime_choice_warning",
                label: "str_concessions_publication_regime_choice_label",
                lightExplanation:
                    "str_concessions_publication_regime_choice_light_explanation",
                standardExplanation:
                    "str_concessions_publication_regime_choice_standard_explanation",
                confirm: "str_concessions_publication_regime_choice_confirm",
            },
            deleteAwardNotice:
                "str_concessions_publication_delete_award_notice",
            deleteAwardNoticeTitle:
                "str_concessions_publication_delete_award_notice_title",
            deleteAwardNoticeDescription:
                "str_concessions_publication_delete_award_notice_description",
            deletingAwardNotice:
                "str_concessions_publication_deleting_award_notice",
            deleteAwardNoticeDone:
                "str_concessions_publication_delete_award_notice_done",
            actions: "str_concessions_publication_actions",
            publishedAt: "str_concessions_publication_published_at",
            amendsPublication: "str_concessions_publication_amends_publication",
            publicationNumber: "str_concessions_publication_publication_number",
            publishing: {
                intro: "str_concessions_publication_publishing_intro",
                publish: "str_concessions_publication_publishing_publish",
                publishing: "str_concessions_publication_publishing_publishing",
                published: "str_concessions_publication_publishing_published",
                confirmTitle:
                    "str_concessions_publication_publishing_confirm_title",
                confirmDescription:
                    "str_concessions_publication_publishing_confirm_description",
                blockedTitle:
                    "str_concessions_publication_publishing_blocked_title",
                blockedDescription:
                    "str_concessions_publication_publishing_blocked_description",
                procedureBatchNotClosedTitle:
                    "str_concessions_publication_publishing_procedure_batch_not_closed_title",
                procedureBatchNotClosedDescription:
                    "str_concessions_publication_publishing_procedure_batch_not_closed_description",
                goToProcedureBatch:
                    "str_concessions_publication_publishing_go_to_procedure_batch",
                formNotValidated:
                    "str_concessions_publication_publishing_form_not_validated",
                formValidated:
                    "str_concessions_publication_publishing_form_validated",
                awaitingTitle:
                    "str_concessions_publication_publishing_awaiting_title",
                awaitingTedDescription:
                    "str_concessions_publication_publishing_awaiting_ted_description",
                awaitingRegistryDescription:
                    "str_concessions_publication_publishing_awaiting_registry_description",
                publishedTitle:
                    "str_concessions_publication_publishing_published_title",
                publishedTedDescription:
                    "str_concessions_publication_publishing_published_ted_description",
                publishedRegistryDescription:
                    "str_concessions_publication_publishing_published_registry_description",
                tedDestinationDescription:
                    "str_concessions_publication_publishing_ted_destination_description",
                registryDestinationDescription:
                    "str_concessions_publication_publishing_registry_destination_description",
            },
        },
    },
    signedDocuments: {
        statusLabel: "str_signed_documents_status_label",
        versions: {
            lockedHint: "str_signed_documents_versions_locked_hint",
            generate: "str_signed_documents_versions_generate",
            generated: "str_signed_documents_versions_generated",
            download: "str_signed_documents_versions_download",
            empty: "str_signed_documents_versions_empty",
            active: "str_signed_documents_versions_active",
            archived: "str_signed_documents_versions_archived",
            viewAll: "str_signed_documents_versions_view_all",
            generatedAt: "str_signed_documents_versions_generated_at",
            activeUntil: "str_signed_documents_versions_active_until",
        },
    },
    publicationStep: {
        tedDestinationTitle: "str_publication_step_ted_destination_title",
        registryDestinationTitle:
            "str_publication_step_registry_destination_title",
        stepReady: "str_publication_step_step_ready",
        stepIncomplete: "str_publication_step_step_incomplete",
        stepUnavailable: "str_publication_step_step_unavailable",
        missingFields: "str_publication_step_missing_fields",
        goToStep: "str_publication_step_go_to_step",
        validationIssuesTitle: "str_publication_step_validation_issues_title",
        validationSeverityError:
            "str_publication_step_validation_severity_error",
        validationSeverityWarning:
            "str_publication_step_validation_severity_warning",
    },
    stepCompletion: {
        inProgress: "str_step_completion_in_progress",
        complete: "str_step_completion_complete",
        locked: "str_step_completion_locked",
    },
    amendmentDraft: {
        label: "str_amendment_draft_label",
        procedureTooltip: "str_amendment_draft_procedure_tooltip",
        concessionTooltip: "str_amendment_draft_concession_tooltip",
    },
    publicationForms: {
        statusLabel: "str_publication_forms_status_label",
        open: "str_publication_forms_open",
        view: "str_publication_forms_view",
        saved: "str_publication_forms_saved",
        statuses: {
            draft: "str_publication_forms_statuses_draft",
            readyToSubmit: "str_publication_forms_statuses_ready_to_submit",
            submitting: "str_publication_forms_statuses_submitting",
            submitted: "str_publication_forms_statuses_submitted",
            published: "str_publication_forms_statuses_published",
            finalized: "str_publication_forms_statuses_finalized",
            awaitingTedPublication:
                "str_publication_forms_statuses_awaiting_ted_publication",
            publicationFailed:
                "str_publication_forms_statuses_publication_failed",
        },
        errors: {
            notFound: "str_publication_forms_errors_not_found",
            unknownForm: "str_publication_forms_errors_unknown_form",
            formNotAvailable: "str_publication_forms_errors_form_not_available",
            invalid: "str_publication_forms_errors_invalid",
            notEditable: "str_publication_forms_errors_not_editable",
            submissionInFlight:
                "str_publication_forms_errors_submission_in_flight",
            invalidStatusTransition:
                "str_publication_forms_errors_invalid_status_transition",
            validationServiceError:
                "str_publication_forms_errors_validation_service_error",
            exportServiceError:
                "str_publication_forms_errors_export_service_error",
            exportedDocumentAlreadyAttached:
                "str_publication_forms_errors_exported_document_already_attached",
            publishedNoticeUnavailable:
                "str_publication_forms_errors_published_notice_unavailable",
            publishedNoticeDocumentSuperseded:
                "str_publication_forms_errors_published_notice_document_superseded",
            internalOnly: {
                exportServiceError:
                    "str_publication_forms_errors_internal_only_export_service_error",
                exportedDocumentAlreadyAttached:
                    "str_publication_forms_errors_internal_only_exported_document_already_attached",
                publishedNoticeUnavailable:
                    "str_publication_forms_errors_internal_only_published_notice_unavailable",
                publishedNoticeDocumentSuperseded:
                    "str_publication_forms_errors_internal_only_published_notice_document_superseded",
            },
            corrigendumSourceNotPublished:
                "str_publication_forms_errors_corrigendum_source_not_published",
        },
        field: {
            currency: "str_publication_forms_field_currency",
            unit: "str_publication_forms_field_unit",
            emailPlaceholder: "str_publication_forms_field_email_placeholder",
            phonePlaceholder: "str_publication_forms_field_phone_placeholder",
            faxPlaceholder: "str_publication_forms_field_fax_placeholder",
            urlPlaceholder: "str_publication_forms_field_url_placeholder",
            boundFromBasicDataTooltip:
                "str_publication_forms_field_bound_from_basic_data_tooltip",
            boundFromBasicDataNoticeTooltip:
                "str_publication_forms_field_bound_from_basic_data_notice_tooltip",
            boundFromConcedentContactDetailsTooltip:
                "str_publication_forms_field_bound_from_concedent_contact_details_tooltip",
            boundFromConcedentContactDetailsNoticeTooltip:
                "str_publication_forms_field_bound_from_concedent_contact_details_notice_tooltip",
            boundFromConcedentNameTooltip:
                "str_publication_forms_field_bound_from_concedent_name_tooltip",
            boundFromConcedentNameNoticeTooltip:
                "str_publication_forms_field_bound_from_concedent_name_notice_tooltip",
            boundFromOpeningDecisionTooltip:
                "str_publication_forms_field_bound_from_opening_decision_tooltip",
            boundFromOpeningDecisionNoticeTooltip:
                "str_publication_forms_field_bound_from_opening_decision_notice_tooltip",
        },
        pager: {
            steps: "str_publication_forms_pager_steps",
            previous: "str_publication_forms_pager_previous",
            next: "str_publication_forms_pager_next",
        },
        tabs: {
            label: "str_publication_forms_tabs_label",
            hasError: "str_publication_forms_tabs_has_error",
        },
        repeatable: {
            add: "str_publication_forms_repeatable_add",
            remove: "str_publication_forms_repeatable_remove",
            removeConfirmTitle:
                "str_publication_forms_repeatable_remove_confirm_title",
            removeConfirmBody:
                "str_publication_forms_repeatable_remove_confirm_body",
        },
        export: {
            action: "str_publication_forms_export_action",
            exporting: "str_publication_forms_export_exporting",
            failed: "str_publication_forms_export_failed",
            yes: "str_publication_forms_export_yes",
            no: "str_publication_forms_export_no",
        },
        diff: {
            instanceCountChanged:
                "str_publication_forms_diff_instance_count_changed",
            instanceAdded: "str_publication_forms_diff_instance_added",
            instanceRemoved: "str_publication_forms_diff_instance_removed",
        },
    },
    subscriptions: {
        emailLabel: "str_subscriptions_email_label",
        emailPlaceholder: "str_subscriptions_email_placeholder",
        submit: "str_subscriptions_submit",
        success: "str_subscriptions_success",
        errors: {
            rateLimited: "str_subscriptions_errors_rate_limited",
            invalidConfirmationCode:
                "str_subscriptions_errors_invalid_confirmation_code",
            notFound: "str_subscriptions_errors_not_found",
            duplicateFilter: "str_subscriptions_errors_duplicate_filter",
        },
        newProcedures: {
            title: "str_subscriptions_new_procedures_title",
            prompt: "str_subscriptions_new_procedures_prompt",
        },
        procedureChanges: {
            title: "str_subscriptions_procedure_changes_title",
            prompt: "str_subscriptions_procedure_changes_prompt",
        },
        newConcessions: {
            title: "str_subscriptions_new_concessions_title",
            prompt: "str_subscriptions_new_concessions_prompt",
        },
        concessionChanges: {
            title: "str_subscriptions_concession_changes_title",
            prompt: "str_subscriptions_concession_changes_prompt",
        },
        confirmation: {
            codeSent: "str_subscriptions_confirmation_code_sent",
            codeLabel: "str_subscriptions_confirmation_code_label",
            submit: "str_subscriptions_confirmation_submit",
        },
        confirmationEmail: {
            subject: "str_subscriptions_confirmation_email_subject",
            title: "str_subscriptions_confirmation_email_title",
            preview: "str_subscriptions_confirmation_email_preview",
            intro: "str_subscriptions_confirmation_email_intro",
            footer: "str_subscriptions_confirmation_email_footer",
        },
        digestEmail: {
            subject: "str_subscriptions_digest_email_subject",
            title: "str_subscriptions_digest_email_title",
            intro: "str_subscriptions_digest_email_intro",
            newProceduresHeading:
                "str_subscriptions_digest_email_new_procedures_heading",
            changedProceduresHeading:
                "str_subscriptions_digest_email_changed_procedures_heading",
            viewProcedureLabel:
                "str_subscriptions_digest_email_view_procedure_label",
            newConcessionsHeading:
                "str_subscriptions_digest_email_new_concessions_heading",
            changedConcessionsHeading:
                "str_subscriptions_digest_email_changed_concessions_heading",
            viewConcessionLabel:
                "str_subscriptions_digest_email_view_concession_label",
            footer: "str_subscriptions_digest_email_footer",
            manageSubscriptionsLabel:
                "str_subscriptions_digest_email_manage_subscriptions_label",
        },
        manage: {
            title: "str_subscriptions_manage_title",
            localeLabel: "str_subscriptions_manage_locale_label",
            localeSaved: "str_subscriptions_manage_locale_saved",
            emptyState: "str_subscriptions_manage_empty_state",
            noCriteriaSelected: "str_subscriptions_manage_no_criteria_selected",
            filterAdded: "str_subscriptions_manage_filter_added",
            filterUpdated: "str_subscriptions_manage_filter_updated",
            filterRemoved: "str_subscriptions_manage_filter_removed",
            removeConfirmTitle: "str_subscriptions_manage_remove_confirm_title",
            removeConfirmBody: "str_subscriptions_manage_remove_confirm_body",
            removeAction: "str_subscriptions_manage_remove_action",
            editAction: "str_subscriptions_manage_edit_action",
            addAction: "str_subscriptions_manage_add_action",
            saveAction: "str_subscriptions_manage_save_action",
            newProceduresSectionTitle:
                "str_subscriptions_manage_new_procedures_section_title",
            newConcessionsSectionTitle:
                "str_subscriptions_manage_new_concessions_section_title",
            procedureChangesSectionTitle:
                "str_subscriptions_manage_procedure_changes_section_title",
            concessionChangesSectionTitle:
                "str_subscriptions_manage_concession_changes_section_title",
            addNewProceduresDialogTitle:
                "str_subscriptions_manage_add_new_procedures_dialog_title",
            editNewProceduresDialogTitle:
                "str_subscriptions_manage_edit_new_procedures_dialog_title",
            addNewConcessionsDialogTitle:
                "str_subscriptions_manage_add_new_concessions_dialog_title",
            editNewConcessionsDialogTitle:
                "str_subscriptions_manage_edit_new_concessions_dialog_title",
        },
    },
} as const;

type LeafValues<T> = T extends string
    ? T
    : T extends Record<string, unknown>
      ? LeafValues<T[keyof T]>
      : never;

export type Keyword =
    | LeafValues<typeof str>
    | (typeof publicationFormKeywords)[number]
    | (typeof bgFormKeywords)[number];

type KeywordTree = string | { readonly [key: string]: KeywordTree };

function collectLeafValues(value: KeywordTree): string[] {
    if (typeof value === "string") {
        return [value];
    }

    return Object.values(value).flatMap(collectLeafValues);
}

export const translationKeys = [
    ...collectLeafValues(str),
    ...publicationFormKeywords,
    ...bgFormKeywords,
] as Keyword[];
