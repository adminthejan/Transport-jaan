import React, { useState, useRef, useEffect } from "react";
import { router, usePage } from "@inertiajs/react";
import { AnimatePresence } from "framer-motion";
import { parsePhoneNumber, isValidPhoneNumber } from 'libphonenumber-js';
import {
    Building2,
    Upload,
    FileText,
    ChevronDown,
    ChevronRight,
    Check,
    X,
    AlertCircle,
    Send,
    Save,
    Trash2,
    Warehouse,
    Truck,
    Car,
    Plane,
    TrainFront,
    Ship,
    Info,
    ArrowLeft,
    ArrowRight,
    Eye,
    Pencil,
    Loader2,
    MapPin,
} from "lucide-react";
import PhoneInput from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { Country, State, City } from "country-state-city";
import ServiceRegistrationFields from "../../../../../Components/vendors/ServiceRegistrationFields";
import VendorShellLayout from "../../../../../Components/vendors/VendorShellLayout";
import ActionModalTemplate from "../../../components/SuperAdmin/Common/ActionModalTemplate";
import { logVendorButtonClick } from "../../../../../utils/vendorActivityLogger";

const CITY_SEARCH_API_URL =
    import.meta.env.VITE_CITY_SEARCH_API_URL || "https://nominatim.openstreetmap.org/search";
const CITY_SEARCH_LIMIT = Number(import.meta.env.VITE_CITY_SEARCH_LIMIT || 8);

// Map category slugs to icons
const categoryIcons = {
    warehousing: Warehouse,
    "courier-services": Truck,
    "vehicle-rental": Car,
    "aviation-service": Plane,
    "railway-service": TrainFront,
    "waterborne-transport": Ship,
};

// Category color scheme
const categoryColors = {
    warehousing: { bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-700", iconBg: "bg-amber-100" },
    "courier-services": { bg: "bg-green-50", border: "border-green-200", text: "text-green-700", iconBg: "bg-green-100" },
    "vehicle-rental": { bg: "bg-blue-50", border: "border-blue-200", text: "text-blue-700", iconBg: "bg-blue-100" },
    "aviation-service": { bg: "bg-purple-50", border: "border-purple-200", text: "text-purple-700", iconBg: "bg-purple-100" },
    "railway-service": { bg: "bg-red-50", border: "border-red-200", text: "text-red-700", iconBg: "bg-red-100" },
    "waterborne-transport": { bg: "bg-cyan-50", border: "border-cyan-200", text: "text-cyan-700", iconBg: "bg-cyan-100" },
};

const VendorProfile = () => {
    const { vendorProfile, serviceCategories, vendorRegistrations, user, flash, errors: pageErrors, canEdit, isRevisionRequested, canAddNewServices, initialStep, selectedServiceSlug } = usePage().props;

    // Also check if any individual service has revision_requested
    const hasAnyServiceRevision = vendorRegistrations
        ? Object.values(vendorRegistrations).some(r => r.status === 'revision_requested')
        : false;
    const needsRevision = isRevisionRequested || hasAnyServiceRevision;

    // Check for draft (new) services when vendor has submitted/approved profile
    const draftServiceCount = vendorRegistrations
        ? Object.values(vendorRegistrations).filter(r => r.status === 'draft').length
        : 0;
    const hasDraftServices = draftServiceCount > 0;

    // Vendor type from signup: "individual" or "business"
    const isBusiness = user?.vendor_type === "business";

    // ─── State ─────────────────────────────────────────────────
    const [currentStep, setCurrentStep] = useState(initialStep || 1);
    const [saving, setSaving] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [expandedCategories, setExpandedCategories] = useState({});
    const [expandedSubCategories, setExpandedSubCategories] = useState({});
    const [serviceFieldValues, setServiceFieldValues] = useState({});
    const [localErrors, setLocalErrors] = useState({});
    const [successMessage, setSuccessMessage] = useState(flash?.success || "");
    const [errorMessage, setErrorMessage] = useState("");
    const [phoneValidationError, setPhoneValidationError] = useState("");
    const [actionModalState, setActionModalState] = useState({ isOpen: false, action: null, payload: null });
    const [isEditingProfileSummary, setIsEditingProfileSummary] = useState(false);
    const fileInputRef = useRef(null);
    const cityDropdownRef = useRef(null);
    const countryDropdownRef = useRef(null);
    const citySearchTimeoutRef = useRef(null);


    // ─── Profile Form State ──────────────────────────────────
    const [profileData, setProfileData] = useState({
        company_name: vendorProfile?.company_name || "",
        business_registration_no: vendorProfile?.business_registration_no || "",
        tax_id: vendorProfile?.tax_id || "",
        business_type: vendorProfile?.business_type || (isBusiness ? "company" : "individual"),
        description: vendorProfile?.description || "",
        website: vendorProfile?.website || "",
        established_year: vendorProfile?.established_year || "",
        employee_count: vendorProfile?.employee_count || "",
        address_line1: vendorProfile?.address_line1 || "",
        address_line2: vendorProfile?.address_line2 || "",
        city: vendorProfile?.city || "",
        state: vendorProfile?.state || "",
        postal_code: vendorProfile?.postal_code || "",
        country: vendorProfile?.country || "Sri Lanka",
        contact_phone: vendorProfile?.contact_phone || "",
        contact_email: vendorProfile?.contact_email || user?.email || "",
        contact_person: vendorProfile?.contact_person || user?.name || "",
    });
    const [logoFile, setLogoFile] = useState(null);
    const [logoPreview, setLogoPreview] = useState(
        vendorProfile?.logo ? `/storage/${vendorProfile.logo}` : null
    );
    const [serviceErrors, setServiceErrors] = useState({});
    const [showCityDropdown, setShowCityDropdown] = useState(false);
    const [showCountryDropdown, setShowCountryDropdown] = useState(false);
    const [citySearchResults, setCitySearchResults] = useState([]);

    const allCountries = Country.getAllCountries();

    const getCountryCodeFromName = (countryName) => {
        const matchedCountry = allCountries.find(
            (country) => country.name.toLowerCase() === (countryName || "").toLowerCase()
        );
        return matchedCountry?.isoCode || "LK";
    };

    const [selectedCountryCode, setSelectedCountryCode] = useState(() =>
        getCountryCodeFromName(vendorProfile?.country || "Sri Lanka")
    );

    const [selectedStateCode, setSelectedStateCode] = useState(() => {
        const countryCode = getCountryCodeFromName(vendorProfile?.country || "Sri Lanka");
        const states = State.getStatesOfCountry(countryCode);
        const matchedState = states.find(
            (state) => state.name.toLowerCase() === (vendorProfile?.state || "").toLowerCase()
        );
        return matchedState?.isoCode || "";
    });

    const availableStates = State.getStatesOfCountry(selectedCountryCode);
    const availableCities = selectedStateCode
        ? City.getCitiesOfState(selectedCountryCode, selectedStateCode)
        : City.getCitiesOfCountry(selectedCountryCode);

    const filteredCountryNames = allCountries
        .map((country) => country.name)
        .filter((countryName) => {
            const query = (profileData.country || "").trim().toLowerCase();
            if (!query) return true;
            return countryName.toLowerCase().includes(query);
        })
        .slice(0, 100);

    const handleCountryChange = (countryName) => {
        handleProfileChange("country", countryName);

        const matchedCountry = allCountries.find(
            (country) => country.name.toLowerCase() === (countryName || "").trim().toLowerCase()
        );

        if (matchedCountry && matchedCountry.isoCode !== selectedCountryCode) {
            setSelectedCountryCode(matchedCountry.isoCode);
            setSelectedStateCode("");
            handleProfileChange("state", "");
            handleProfileChange("city", "");
        }
    };

    const handleStateChange = (stateCode) => {
        const state = availableStates.find((s) => s.isoCode === stateCode);
        setSelectedStateCode(stateCode);
        handleProfileChange("state", state?.name || "");
    };

    const handleCityChange = (cityName) => {
        handleProfileChange("city", cityName);
    };

    const handleCityInputChange = (cityName) => {
        handleCityChange(cityName);
        setShowCityDropdown(true);

        if (citySearchTimeoutRef.current) {
            clearTimeout(citySearchTimeoutRef.current);
        }

        if (!cityName || cityName.trim().length < 2) {
            setCitySearchResults([]);
            return;
        }

        citySearchTimeoutRef.current = setTimeout(async () => {
            try {
                const response = await fetch(
                    `${CITY_SEARCH_API_URL}?format=jsonv2&addressdetails=1&limit=${CITY_SEARCH_LIMIT}&city=${encodeURIComponent(cityName.trim())}`,
                    {
                        headers: {
                            Accept: "application/json",
                        },
                    }
                );

                if (!response.ok) {
                    setCitySearchResults([]);
                    return;
                }

                const data = await response.json();
                const results = (Array.isArray(data) ? data : [])
                    .map((item) => {
                        const address = item?.address || {};
                        const resolvedCity =
                            address.city ||
                            address.town ||
                            address.village ||
                            address.municipality ||
                            address.county ||
                            item?.name ||
                            "";

                        return {
                            city: resolvedCity,
                            state: address.state || address.region || "",
                            country: address.country || "",
                        };
                    })
                    .filter((item) => item.city)
                    .filter(
                        (item, index, arr) =>
                            arr.findIndex(
                                (c) =>
                                    c.city.toLowerCase() === item.city.toLowerCase() &&
                                    c.country.toLowerCase() === item.country.toLowerCase()
                            ) === index
                    );

                setCitySearchResults(results);
            } catch {
                setCitySearchResults([]);
            }
        }, 250);
    };

    const handleCitySelect = (item) => {
        handleProfileChange("city", item.city);
        if (item.state) {
            handleProfileChange("state", item.state);
        }
        if (item.country) {
            handleProfileChange("country", item.country);

            const matchedCountry = allCountries.find(
                (country) => country.name.toLowerCase() === item.country.toLowerCase()
            );
            if (matchedCountry) {
                setSelectedCountryCode(matchedCountry.isoCode);
                setSelectedStateCode("");
            }
        }
        setShowCityDropdown(false);
    };

    const handleCountrySelect = (countryName) => {
        handleCountryChange(countryName);
        setShowCountryDropdown(false);
    };

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (cityDropdownRef.current && !cityDropdownRef.current.contains(event.target)) {
                setShowCityDropdown(false);
            }
            if (countryDropdownRef.current && !countryDropdownRef.current.contains(event.target)) {
                setShowCountryDropdown(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            if (citySearchTimeoutRef.current) {
                clearTimeout(citySearchTimeoutRef.current);
            }
        };
    }, []);

    // ─── Phone Validation ────────────────────────────────────
    const validatePhone = (phone) => {
        // Check if phone is empty
        if (!phone || phone.trim() === '') {
            return { valid: false, message: 'Phone number is required' };
        }

        try {
            // Add + prefix if not present for proper validation
            const phoneWithPlus = phone.startsWith('+') ? phone : '+' + phone;

            // Validate using libphonenumber-js
            if (!isValidPhoneNumber(phoneWithPlus)) {
                return {
                    valid: false,
                    message: 'Please enter a valid phone number'
                };
            }

            // Parse the phone number to get more details
            const phoneNumber = parsePhoneNumber(phoneWithPlus);

            // Additional check to ensure it's a valid mobile/fixed line
            if (!phoneNumber.isValid()) {
                return {
                    valid: false,
                    message: 'Please enter a valid phone number'
                };
            }

            return { valid: true, message: '' };
        } catch (error) {
            return {
                valid: false,
                message: 'Please enter a valid phone number with country code'
            };
        }
    };

    const handlePhoneChange = (phone) => {
        handleProfileChange('contact_phone', phone);
        const validation = validatePhone(phone);
        setPhoneValidationError(validation.valid ? '' : validation.message);
    };

    // ─── Sri Lankan NIC Validation ──────────────────────────
    const validateNIC = (nic) => {
        // Check if NIC is empty
        if (!nic || nic.trim() === '') {
            return { valid: false, message: 'NIC number is required' };
        }

        const nicClean = nic.trim().toUpperCase();

        // Old format: 9 digits + 1 letter (V, X, Y, W)
        const oldFormatRegex = /^\d{9}[VXYW]$/;
        // New format: 12 digits
        const newFormatRegex = /^\d{12}$/;

        if (oldFormatRegex.test(nicClean)) {
            return { valid: true, message: '' };
        }

        if (newFormatRegex.test(nicClean)) {
            return { valid: true, message: '' };
        }

        return {
            valid: false,
            message: 'Invalid NIC format. Please enter either 9 digits + letter (V,X,Y,W) or 12 digits'
        };
    };

    const handleNICChange = (value) => {
        // Remove any invalid characters - allow only digits and letters V, X, Y, W
        const cleanedValue = value.replace(/[^0-9VXYW]/gi, '').toUpperCase();

        // Enforce max length: 12 for new format
        const limitedValue = cleanedValue.slice(0, 12);

        handleProfileChange('business_registration_no', limitedValue);

        // Clear error if valid
        if (limitedValue && validateNIC(limitedValue).valid) {
            setLocalErrors((prev) => {
                const next = { ...prev };
                delete next['business_registration_no'];
                return next;
            });
        }
    };

    // ─── Constants (Defined early for use in effects) ────────
    const isReadOnly = vendorProfile?.submission_status === "submitted" || vendorProfile?.submission_status === "approved";
    const isApprovedVendor = vendorProfile?.submission_status === "approved";
    const registeredServiceCount = vendorRegistrations ? Object.keys(vendorRegistrations).length : 0;

    const stepRouteName = (stepNumber) => {
        if (stepNumber === 1) return "vendor.profile.step1";
        if (stepNumber === 2) return "vendor.profile.step2";
        if (stepNumber === 3) return "vendor.profile.step3";
        return "vendor.profile.index";
    };

    const navigateToStep = (stepNumber, extraQuery = {}) => {
        setCurrentStep(stepNumber);
        router.get(route(stepRouteName(stepNumber)), extraQuery, {
            preserveScroll: true,
            preserveState: true,
            replace: true,
        });
    };

    const logButtonActivity = (buttonName, extra = {}) => {
        logVendorButtonClick(buttonName, {
            screen: "vendor_profile",
            step: currentStep,
            ...extra,
        });
    };

    // Auto-clear success messages
    useEffect(() => {
        if (flash?.success) {
            setSuccessMessage(flash.success);
            const timer = setTimeout(() => setSuccessMessage(""), 4000);
            return () => clearTimeout(timer);
        }
    }, [flash?.success]);

    // Show backend errors
    useEffect(() => {
        if (pageErrors && Object.keys(pageErrors).length > 0) {
            const firstError = Object.values(pageErrors)[0];
            setErrorMessage(typeof firstError === "string" ? firstError : JSON.stringify(firstError));
            const timer = setTimeout(() => setErrorMessage(""), 5000);
            return () => clearTimeout(timer);
        }
    }, [pageErrors]);

    // If profile is submitted or approved, auto-navigate to step 3 (review)
    // If revision_requested, also go to step 3 so vendor sees the banner first
    useEffect(() => {
        if (selectedServiceSlug) {
            setCurrentStep(2);
            return;
        }

        if (initialStep) {
            setCurrentStep(initialStep);
            return;
        }

        if (vendorProfile?.submission_status === "submitted" || vendorProfile?.submission_status === "approved" || vendorProfile?.submission_status === "revision_requested") {
            setCurrentStep(3);
        }
    }, [initialStep, selectedServiceSlug, vendorProfile?.submission_status]);

    // Auto-expand service category from URL query parameter
    useEffect(() => {
        const serviceSlug = selectedServiceSlug;

        if (serviceSlug && serviceCategories) {
            setCurrentStep(2);

            // Find the category with matching slug
            const matchingCategory = serviceCategories.find(
                cat => cat.slug === serviceSlug
            );

            if (matchingCategory) {
                // Auto-expand this category
                setExpandedCategories(prev => ({ ...prev, [matchingCategory.id]: true }));

                // Scroll to the category after a short delay (to ensure DOM is ready)
                setTimeout(() => {
                    const categoryElement = document.getElementById(`category-${matchingCategory.id}`);
                    if (categoryElement) {
                        categoryElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }
                }, 300);
            }
        }
    }, [selectedServiceSlug, serviceCategories]);

    // ─── Helpers ──────────────────────────────────────────────

    const toggleCategory = (catId) => {
        setExpandedCategories((prev) => ({ ...prev, [catId]: !prev[catId] }));
    };

    const toggleSubCategory = (subCatId) => {
        setExpandedSubCategories((prev) => ({
            ...prev,
            [subCatId]: !prev[subCatId],
        }));
    };

    const isSubCategoryRegistered = (subCatId) => {
        return vendorRegistrations && vendorRegistrations[subCatId] !== undefined;
    };

    const getSubCatRegistration = (subCatId) => {
        return vendorRegistrations?.[subCatId] || null;
    };

    // ─── Step 1: Save Profile ─────────────────────────────────
    const handleProfileChange = (field, value) => {
        setProfileData((prev) => ({ ...prev, [field]: value }));
        // Clear field error
        if (localErrors[field]) {
            setLocalErrors((prev) => {
                const next = { ...prev };
                delete next[field];
                return next;
            });
        }
    };

    const saveProfileOnly = () => {
        logButtonActivity("save_profile_summary");

        if (!validateProfile()) {
            setErrorMessage("Please fill in all required fields.");
            setTimeout(() => setErrorMessage(""), 4000);
            return;
        }

        setSaving(true);
        const formData = new FormData();

        Object.entries(profileData).forEach(([key, value]) => {
            const finalValue = value === null || value === undefined ? '' : value;
            formData.append(key, finalValue);
        });

        if (logoFile) {
            formData.append("logo", logoFile);
        }

        router.post(route("vendor.profile.save"), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setSaving(false);
                setIsEditingProfileSummary(false);
                setSuccessMessage("Profile updated successfully!");
                setTimeout(() => setSuccessMessage(""), 3000);
            },
            onError: (errors) => {
                setSaving(false);
                setLocalErrors(errors);
                setErrorMessage("Failed to save profile. Please check your inputs.");
                setTimeout(() => setErrorMessage(""), 4000);
            },
        });
    };

    const saveProfileAndNavigate = () => {
        logButtonActivity("save_profile_continue", { targetType: "step", targetId: 2 });

        if (!validateProfile()) {
            setErrorMessage("Please fill in all required fields to continue.");
            setTimeout(() => setErrorMessage(""), 4000);
            return;
        }

        setSaving(true);
        const formData = new FormData();

        Object.entries(profileData).forEach(([key, value]) => {
            // Ensure empty strings are sent as empty strings, not null
            const finalValue = value === null || value === undefined ? '' : value;
            formData.append(key, finalValue);
        });

        if (logoFile) {
            formData.append("logo", logoFile);
        }

        router.post(route("vendor.profile.save"), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setSaving(false);
                setSuccessMessage("Profile saved!");
                setTimeout(() => setSuccessMessage(""), 2000);
                navigateToStep(2);
            },
            onError: (errors) => {
                setSaving(false);
                setLocalErrors(errors);
                setErrorMessage("Failed to save profile. Please check your inputs.");
                setTimeout(() => setErrorMessage(""), 4000);
            },
        });
    };

    const handleLogoChange = (e) => {
        const file = e.target.files[0];
        if (file) {
            setLogoFile(file);
            setLogoPreview(URL.createObjectURL(file));
        }
    };

    const removeLogo = () => {
        logButtonActivity("remove_logo", {
            targetType: "vendor_profile",
            targetId: vendorProfile?.id || null,
        });

        if (vendorProfile?.logo) {
            router.delete(route("vendor.profile.logo.remove"), {
                preserveScroll: true,
            });
        }
        setLogoFile(null);
        setLogoPreview(null);
    };

    const validateProfile = () => {
        const errs = {};
        if (!profileData.company_name.trim()) {
            errs.company_name = isBusiness ? "Company name is required" : "Full name is required";
        }
        if (isBusiness && !profileData.business_registration_no.trim()) {
            errs.business_registration_no = "Registration number is required";
        }
        if (!isBusiness) {
            const nicValidation = validateNIC(profileData.business_registration_no);
            if (!nicValidation.valid) {
                errs.business_registration_no = nicValidation.message;
            }
        }
        if (!profileData.address_line1.trim()) errs.address_line1 = "Address is required";
        if (!profileData.city.trim()) errs.city = "City is required";
        if (!profileData.contact_phone.trim()) {
            errs.contact_phone = "Phone number is required";
        } else {
            // Validate phone number using the library
            const phoneValidation = validatePhone(profileData.contact_phone);
            if (!phoneValidation.valid) {
                errs.contact_phone = phoneValidation.message;
            }
        }
        if (!profileData.contact_email.trim()) errs.contact_email = "Email is required";
        if (!profileData.contact_person.trim()) errs.contact_person = "Contact person is required";
        setLocalErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const validateServiceFields = (requiredFields, values) => {
        const errs = {};
        requiredFields.forEach((field) => {
            const val = values[field.key];
            // Checkboxes are optional - skip validation for checkbox type
            if (field.type === "checkbox") {
                return; // Skip checkbox validation
            }
            // Only validate file fields if they're required or not optional
            if (field.required || field.type !== "file_optional") {
                if (field.type === "file" || field.type === "file_with_dates") {
                    if (!val || (!val.file && !val.existing_file)) {
                        errs[field.key] = "Please upload a document";
                    } else if (field.type === "file_with_dates") {
                        if (!val.effective_date) errs[field.key] = "Effective date is required";
                        if (!val.expiry_date) errs[field.key] = "Expiry date is required";
                    }
                }
            }
        });
        return errs;
    };

    const saveProfile = () => {
        if (!validateProfile()) return;

        setSaving(true);
        const formData = new FormData();

        Object.entries(profileData).forEach(([key, value]) => {
            // Ensure empty strings are sent as empty strings, not null
            const finalValue = value === null || value === undefined ? '' : value;
            formData.append(key, finalValue);
        });

        if (logoFile) {
            formData.append("logo", logoFile);
        }

        router.post(route("vendor.profile.save"), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setSaving(false);
                setSuccessMessage("Business profile saved successfully!");
                setTimeout(() => setSuccessMessage(""), 3000);
            },
            onError: (errors) => {
                setSaving(false);
                setLocalErrors(errors);
            },
        });
    };

    // ─── Step 2: Save Service Registration ────────────────────
    const handleServiceFieldChange = (subCatId, values) => {
        setServiceFieldValues((prev) => ({ ...prev, [subCatId]: values }));
    };

    const saveServiceRegistration = (subCategory, closeModalOnFinish = false) => {
        logButtonActivity("save_service_registration", {
            serviceName: subCategory?.name,
            targetType: "vendor_service_registration",
            targetId: subCategory?.id,
        });

        const requiredFields = subCategory.required_fields || [];
        const values = serviceFieldValues[subCategory.id] || {};
        const fieldErrors = validateServiceFields(requiredFields, values);

        if (Object.keys(fieldErrors).length > 0) {
            setServiceErrors((prev) => ({ ...prev, [subCategory.id]: fieldErrors }));
            setErrorMessage("Please fill in all required fields before saving.");
            setTimeout(() => setErrorMessage(""), 4000);
            return;
        }

        setSaving(true);
        const formData = new FormData();

        // Build the form data matching the controller's expected structure
        Object.entries(values).forEach(([key, val]) => {
            if (val instanceof File) {
                formData.append(`fields[${key}][file]`, val);
            } else if (typeof val === "boolean") {
                formData.append(`fields[${key}]`, val ? "1" : "0");
            } else if (typeof val === "object" && val !== null) {
                if (val.file instanceof File) {
                    formData.append(`fields[${key}][file]`, val.file);
                } else if (val.existing_file || val.file) {
                    formData.append(`fields[${key}][existing_file]`, val.file || val.existing_file || "");
                    formData.append(`fields[${key}][existing_name]`, val.original_name || val.existing_name || "");
                }

                if (val.effective_date) {
                    formData.append(`fields[${key}][effective_date]`, val.effective_date);
                }
                if (val.expiry_date) {
                    formData.append(`fields[${key}][expiry_date]`, val.expiry_date);
                }
            }
        });

        router.post(route("vendor.profile.service.save", subCategory.id), formData, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setSaving(false);
                setSuccessMessage(`${subCategory.name} registration saved!`);
                setTimeout(() => setSuccessMessage(""), 3000);
                if (closeModalOnFinish) {
                    closeActionModal();
                }
            },
            onError: (errors) => {
                setSaving(false);
                setErrorMessage("Failed to save service registration. Please check your inputs.");
                setTimeout(() => setErrorMessage(""), 4000);
                if (closeModalOnFinish) {
                    closeActionModal();
                }
            },
        });
    };

    const handleServiceRegistrationAction = (subCategory, isRevisionService, isRegistered, isRejectedService) => {
        // For rejected services, directly save without modal
        if (isRejectedService) {
            saveServiceRegistration(subCategory);
            return;
        }

        // For revision services or already registered services, open confirmation modal
        if (isRevisionService || isRegistered) {
            openActionModal("update_service", { subCategory, isRevisionService });
            return;
        }

        // For new draft services, directly save
        saveServiceRegistration(subCategory);
    };

    const openActionModal = (action, payload = null) => {
        setActionModalState({ isOpen: true, action, payload });
    };

    const closeActionModal = () => {
        setActionModalState({ isOpen: false, action: null, payload: null });
    };

    const getActionModalConfig = () => {
        if (actionModalState.action === "remove_service") {
            return {
                title: "Remove Service Registration",
                description: `Are you sure you want to remove registration for ${actionModalState.payload?.name || "this service"}?`,
                confirmText: "Remove",
                confirmClassName: "bg-red-600 hover:bg-red-700",
                processingText: "Removing...",
            };
        }

        if (actionModalState.action === "submit_profile") {
            return {
                title: needsRevision ? "Confirm Resubmission" : "Confirm Submission",
                description: needsRevision
                    ? "Are you sure you want to resubmit your profile? The admin will review your updated information."
                    : "Are you sure you want to submit your profile for review? You won't be able to make changes after submission.",
                confirmText: needsRevision ? "Resubmit" : "Submit",
                confirmClassName: "bg-blue-600 hover:bg-blue-700",
                processingText: needsRevision ? "Resubmitting..." : "Submitting...",
            };
        }

        if (actionModalState.action === "update_service") {
            const isRevisionService = Boolean(actionModalState.payload?.isRevisionService);
            const serviceName = actionModalState.payload?.subCategory?.name || "this service";

            return {
                title: isRevisionService ? "Confirm Update & Fix" : "Confirm Service Update",
                description: isRevisionService
                    ? `Are you sure you want to update and fix ${serviceName}?`
                    : `Are you sure you want to update ${serviceName}?`,
                confirmText: isRevisionService ? "Update & Fix" : "Update",
                confirmClassName: "bg-blue-600 hover:bg-blue-700",
                processingText: isRevisionService ? "Updating..." : "Saving...",
            };
        }

        if (actionModalState.action === "submit_new_services") {
            return {
                title: "Confirm New Services Submission",
                description: `Submit ${draftServiceCount} new service(s) for admin review? Your existing services are not affected.`,
                confirmText: "Submit",
                confirmClassName: "bg-blue-600 hover:bg-blue-700",
                processingText: "Submitting...",
            };
        }

        return null;
    };

    const handleActionConfirm = () => {
        if (actionModalState.action === "remove_service") {
            logButtonActivity("confirm_remove_service", {
                serviceName: actionModalState.payload?.name,
                targetType: "vendor_service_registration",
                targetId: actionModalState.payload?.id,
            });

            const subCategory = actionModalState.payload;
            if (!subCategory) {
                closeActionModal();
                return;
            }

            router.delete(route("vendor.profile.service.remove", subCategory.id), {
                preserveScroll: true,
                onSuccess: () => {
                    setSuccessMessage(`${subCategory.name} registration removed.`);
                    setTimeout(() => setSuccessMessage(""), 3000);
                },
                onFinish: () => {
                    closeActionModal();
                },
            });
            return;
        }

        if (actionModalState.action === "submit_profile") {
            logButtonActivity("confirm_submit_profile", {
                targetType: "vendor_profile",
                targetId: vendorProfile?.id || null,
            });

            setSubmitting(true);
            router.post(route("vendor.profile.submit"), {}, {
                preserveScroll: true,
                onSuccess: () => {
                    setSubmitting(false);
                    closeActionModal();
                },
                onError: (errors) => {
                    setSubmitting(false);
                    const firstError = Object.values(errors)[0];
                    setErrorMessage(typeof firstError === "string" ? firstError : "Submission failed.");
                    setTimeout(() => setErrorMessage(""), 5000);
                    closeActionModal();
                },
            });
            return;
        }

        if (actionModalState.action === "update_service") {
            logButtonActivity("confirm_update_service", {
                serviceName: actionModalState.payload?.subCategory?.name,
                targetType: "vendor_service_registration",
                targetId: actionModalState.payload?.subCategory?.id,
            });

            const subCategory = actionModalState.payload?.subCategory;
            if (!subCategory) {
                closeActionModal();
                return;
            }

            saveServiceRegistration(subCategory, true);
            return;
        }

        if (actionModalState.action === "submit_new_services") {
            logButtonActivity("confirm_submit_new_services", {
                metadata: { draft_service_count: draftServiceCount },
            });

            setSubmitting(true);
            router.post(route("vendor.profile.submit-new-services"), {}, {
                preserveScroll: true,
                onSuccess: () => {
                    setSubmitting(false);
                    closeActionModal();
                },
                onError: (errors) => {
                    setSubmitting(false);
                    const firstError = Object.values(errors)[0];
                    setErrorMessage(typeof firstError === "string" ? firstError : "Submission failed.");
                    setTimeout(() => setErrorMessage(""), 5000);
                    closeActionModal();
                },
            });
        }
    };

    const removeServiceRegistration = (subCategory) => {
        logButtonActivity("remove_service_registration", {
            serviceName: subCategory?.name,
            targetType: "vendor_service_registration",
            targetId: subCategory?.id,
        });
        openActionModal("remove_service", subCategory);
    };

    // ─── Step 3: Submit for Review ────────────────────────────
    const submitForReview = () => {
        logButtonActivity("submit_for_review", { targetType: "vendor_profile", targetId: vendorProfile?.id || null });

        if (!vendorProfile) {
            setErrorMessage("Please complete your business profile first (Step 1).");
            setTimeout(() => setErrorMessage(""), 4000);
            return;
        }
        if (registeredServiceCount === 0) {
            setErrorMessage("Please register for at least one service (Step 2).");
            setTimeout(() => setErrorMessage(""), 4000);
            return;
        }

        openActionModal("submit_profile");
    };

    // ─── Submit New Services (for submitted/approved vendors) ──
    const submitNewServices = () => {
        logButtonActivity("submit_new_services", { metadata: { draft_service_count: draftServiceCount } });

        if (!hasDraftServices) {
            setErrorMessage("No new services to submit.");
            setTimeout(() => setErrorMessage(""), 4000);
            return;
        }

        openActionModal("submit_new_services");
    };

    // ─── STEP INDICATOR ───────────────────────────────────────
    const steps = [
        { num: 1, label: "Business Profile", icon: Building2 },
        { num: 2, label: "Service Registration", icon: FileText },
        { num: 3, label: "Review & Submit", icon: Send },
    ];

    const actionModalConfig = getActionModalConfig();

    // ─── RENDER ───────────────────────────────────────────────
    return (
        <VendorShellLayout activeService="All Bookings">
            <div className="w-full">

                {/* Page Title */}
                <div className="bg-white border-b border-[#D5DCE6] shadow-sm">
                    <div className="px-4 sm:px-6 lg:px-8 xl:pl-6 py-4 flex items-center justify-between">
                        <div>
                            <h1 className="text-xl font-bold text-gray-800">Service Provider Registration</h1>
                            <p className="text-sm text-gray-600">Complete your business profile and register for services</p>
                        </div>
                        {vendorProfile?.submission_status && (
                            <span
                                className={`px-3 py-1 rounded-full text-xs font-semibold ${vendorProfile.submission_status === "draft"
                                        ? "bg-gray-100 text-gray-600"
                                        : vendorProfile.submission_status === "submitted"
                                            ? "bg-blue-100 text-blue-700"
                                            : vendorProfile.submission_status === "approved"
                                                ? "bg-green-100 text-green-700"
                                                : vendorProfile.submission_status === "revision_requested"
                                                    ? "bg-amber-100 text-amber-700"
                                                    : "bg-red-100 text-red-700"
                                    }`}
                            >
                                {vendorProfile.submission_status === "draft" && "Draft"}
                                {vendorProfile.submission_status === "submitted" && "Under Review"}
                                {vendorProfile.submission_status === "approved" && "Approved"}
                                {vendorProfile.submission_status === "revision_requested" && "Revision Requested"}
                                {vendorProfile.submission_status === "rejected" && "Rejected"}
                            </span>
                        )}
                    </div>
                </div>

                {/* Step Indicator */}
                <div className="bg-white border-b border-[#E3E8EF]">
                    <div className="px-4 sm:px-6 lg:px-8 xl:pl-6 py-4">
                        <div className="flex items-center justify-between">
                            {steps.map((step, idx) => {
                                const StepIcon = step.icon;
                                const isActive = currentStep === step.num;
                                const isCompleted = currentStep > step.num;
                                const isStepDisabled = (isReadOnly && !canAddNewServices)
                                    || (isApprovedVendor && (step.num === 1 || step.num === 2));

                                return (
                                    <React.Fragment key={step.num}>
                                        <button
                                            onClick={() => {
                                                if (isStepDisabled) return;

                                                logButtonActivity("stepper_click", {
                                                    targetType: "step",
                                                    targetId: step.num,
                                                    description: `Vendor clicked Step ${step.num}: ${step.label}.`,
                                                });

                                                // Validate when moving forward from step 1 to step 2
                                                if (step.num === 2 && currentStep === 1) {
                                                    if (!validateProfile()) {
                                                        setErrorMessage("Please fill in all required fields to continue.");
                                                        setTimeout(() => setErrorMessage(""), 4000);
                                                        return;
                                                    }
                                                }

                                                // Validate when moving forward from step 2 to step 3
                                                if (step.num === 3 && currentStep === 2) {
                                                    if (registeredServiceCount === 0) {
                                                        setErrorMessage("Please register for at least one service before proceeding.");
                                                        setTimeout(() => setErrorMessage(""), 4000);
                                                        return;
                                                    }
                                                }

                                                navigateToStep(step.num);
                                            }}
                                            disabled={isStepDisabled}
                                            className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-5 py-2 sm:py-3 rounded-xl transition-all ${isActive
                                                    ? "bg-[#0955AC] text-white shadow-lg shadow-blue-200"
                                                    : isCompleted
                                                        ? "bg-green-50 text-green-700 hover:bg-green-100"
                                                        : "bg-[#F1F4F9] text-gray-600 hover:bg-gray-100"
                                                } ${isStepDisabled ? "cursor-default" : "cursor-pointer"}`}
                                        >
                                            <div
                                                className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${isActive
                                                        ? "bg-white text-[#0955AC]"
                                                        : isCompleted
                                                            ? "bg-green-700 text-white"
                                                            : "bg-gray-200 text-gray-600"
                                                    }`}
                                            >
                                                {isCompleted ? (
                                                    <Check className="w-4 h-4" />
                                                ) : (
                                                    step.num
                                                )}
                                            </div>
                                            <div className="hidden sm:block text-left">
                                                <p className="text-xs font-medium opacity-70">
                                                    Step {step.num}
                                                </p>
                                                <p className="text-sm font-semibold">
                                                    {step.label}
                                                </p>
                                            </div>
                                        </button>
                                        {idx < steps.length - 1 && (
                                            <div
                                                className={`flex-1 h-[2px] mx-2 ${currentStep > step.num
                                                        ? "bg-green-400"
                                                        : "bg-gray-200"
                                                    }`}
                                            />
                                        )}
                                    </React.Fragment>
                                );
                            })}
                        </div>
                    </div>
                </div>

                {/* Toast Messages */}
                {successMessage && (
                    <div className="fixed top-4 right-4 z-50 animate-fade-in">
                        <div className="bg-green-700 text-white px-5 py-3 rounded-lg shadow-lg flex items-center gap-2">
                            <Check className="w-4 h-4" />
                            <span className="text-sm font-medium">{successMessage}</span>
                            <button onClick={() => setSuccessMessage("")} className="ml-2">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}
                {errorMessage && (
                    <div className="fixed top-4 right-4 z-50 animate-fade-in">
                        <div className="bg-red-500 text-white px-5 py-3 rounded-lg shadow-lg flex items-center gap-2">
                            <AlertCircle className="w-4 h-4" />
                            <span className="text-sm font-medium">{errorMessage}</span>
                            <button onClick={() => setErrorMessage("")} className="ml-2">
                                <X className="w-4 h-4" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Content */}
                <div className="px-4 sm:px-6 lg:px-8 xl:pr-8 xl:pl-6 pt-6 pb-8 lg:pb-12">
                    {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ STEP 1 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                    {currentStep === 1 && (
                        <div className="space-y-6">
                            {/* Company Logo — business only */}
                            {isBusiness && (
                                <div className="bg-white rounded-xl shadow-sm p-6">
                                    <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                        <Building2 className="w-5 h-5 text-[#0955AC]" />
                                        Company Logo
                                    </h2>
                                    <div className="flex items-center gap-5">
                                        {logoPreview ? (
                                            <div className="relative">
                                                <img
                                                    src={logoPreview}
                                                    alt="Logo"
                                                    className="w-24 h-24 rounded-xl object-cover border-2 border-[#D5DCE6]"
                                                />
                                                {!isReadOnly && (
                                                    <button
                                                        type="button"
                                                        onClick={removeLogo}
                                                        className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600 shadow"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                )}
                                            </div>
                                        ) : (
                                            <label className="w-24 h-24 rounded-xl border-2 border-dashed border-gray-300 flex flex-col items-center justify-center cursor-pointer hover:border-[#0955AC] hover:bg-blue-50 transition-colors">
                                                <Upload className="w-6 h-6 text-gray-600" />
                                                <span className="text-[10px] text-gray-600 mt-1">
                                                    Upload
                                                </span>
                                                <input
                                                    type="file"
                                                    ref={fileInputRef}
                                                    className="hidden"
                                                    accept="image/*"
                                                    onChange={handleLogoChange}
                                                    disabled={isReadOnly}
                                                />
                                            </label>
                                        )}
                                        <div className="text-sm text-gray-600">
                                            <p className="font-medium text-gray-700">Upload your company logo</p>
                                            <p className="text-xs mt-1">Recommended: 200×200px, PNG or JPG, max 2MB</p>
                                        </div>
                                    </div>
                                </div>
                            )}

                            {/* Business / Personal Information */}
                            <div className="bg-white rounded-xl shadow-sm p-6">
                                <h2 className="text-lg font-bold text-gray-800 mb-4 flex items-center gap-2">
                                    <Building2 className="w-5 h-5 text-[#0955AC]" />
                                    {isBusiness ? "Business Information" : "Personal Information"}
                                </h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Company Name / Full Name */}
                                    <div className={isBusiness ? "md:col-span-2" : ""}>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {isBusiness ? "Company Name" : "Full Name"} <span className="text-red-600">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={profileData.company_name}
                                            onChange={(e) => handleProfileChange("company_name", e.target.value)}
                                            disabled={isReadOnly}
                                            className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.company_name ? "border-red-400" : "border-gray-300"
                                                }`}
                                            placeholder={isBusiness ? "Enter your company name" : "Enter your full name"}
                                        />
                                        {localErrors.company_name && (
                                            <p className="text-xs text-red-600 mt-1">{localErrors.company_name}</p>
                                        )}
                                    </div>

                                    {/* NIC Number — individual only */}
                                    {!isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                NIC Number <span className="text-red-600">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={profileData.business_registration_no}
                                                onChange={(e) => handleNICChange(e.target.value)}
                                                disabled={isReadOnly}
                                                maxLength="12"
                                                className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.business_registration_no ? "border-red-400" : "border-gray-300"
                                                    }`}
                                                placeholder="Enter your NIC number "
                                            />
                                            {localErrors.business_registration_no && (
                                                <p className="text-xs text-red-600 mt-1">{localErrors.business_registration_no}</p>
                                            )}
                                        </div>
                                    )}

                                    {/* Business Registration — business only */}
                                    {isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Business Registration No. <span className="text-red-600">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={profileData.business_registration_no}
                                                onChange={(e) => handleProfileChange("business_registration_no", e.target.value)}
                                                disabled={isReadOnly}
                                                className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.business_registration_no ? "border-red-400" : "border-gray-300"
                                                    }`}
                                                placeholder="e.g. PV00012345"
                                            />
                                            {localErrors.business_registration_no && (
                                                <p className="text-xs text-red-600 mt-1">{localErrors.business_registration_no}</p>
                                            )}
                                        </div>
                                    )}

                                    {/* Tax ID — business only */}
                                    {isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Tax Identification Number
                                            </label>
                                            <input
                                                type="text"
                                                value={profileData.tax_id}
                                                onChange={(e) => handleProfileChange("tax_id", e.target.value)}
                                                disabled={isReadOnly}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                placeholder="Tax ID (optional)"
                                            />
                                        </div>
                                    )}

                                    {/* Business Type — business only */}
                                    {isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Business Type
                                            </label>
                                            <select
                                                value={profileData.business_type}
                                                onChange={(e) => handleProfileChange("business_type", e.target.value)}
                                                disabled={isReadOnly}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                            >
                                                <option value="company">Company (Pvt Ltd)</option>
                                                <option value="partnership">Partnership</option>
                                            </select>
                                        </div>
                                    )}

                                    {/* Established Year — business only */}
                                    {isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Year Established
                                            </label>
                                            <input
                                                type="number"
                                                min="1900"
                                                max={new Date().getFullYear()}
                                                value={profileData.established_year}
                                                onChange={(e) => handleProfileChange("established_year", e.target.value)}
                                                disabled={isReadOnly}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                placeholder="e.g. 2010"
                                            />
                                        </div>
                                    )}

                                    {/* Employee Count — business only */}
                                    {isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Number of Employees
                                            </label>
                                            <input
                                                type="number"
                                                min="1"
                                                value={profileData.employee_count}
                                                onChange={(e) => handleProfileChange("employee_count", e.target.value)}
                                                disabled={isReadOnly}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                placeholder="Number of employees"
                                            />
                                        </div>
                                    )}

                                    {/* Website — business only */}
                                    {isBusiness && (
                                        <div>
                                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                                Website
                                            </label>
                                            <input
                                                type="url"
                                                value={profileData.website}
                                                onChange={(e) => handleProfileChange("website", e.target.value)}
                                                disabled={isReadOnly}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                placeholder="https://example.com"
                                            />
                                        </div>
                                    )}

                                    {/* Description */}
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            {isBusiness ? "Business Description" : "About Yourself"}
                                        </label>
                                        <textarea
                                            rows={3}
                                            value={profileData.description}
                                            onChange={(e) => handleProfileChange("description", e.target.value)}
                                            disabled={isReadOnly}
                                            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent resize-none"
                                            placeholder={isBusiness ? "Briefly describe your business..." : "Briefly describe your services..."}
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Address */}
                            <div className="bg-white rounded-xl shadow-sm p-6">
                                <h2 className="text-lg font-bold text-gray-800 mb-4">{isBusiness ? "Business Address" : "Residential Address"}</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Address Line 1 <span className="text-red-600">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={profileData.address_line1}
                                            onChange={(e) => handleProfileChange("address_line1", e.target.value)}
                                            disabled={isReadOnly}
                                            className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.address_line1 ? "border-red-400" : "border-gray-300"
                                                }`}
                                            placeholder="Street address"
                                        />
                                        {localErrors.address_line1 && (
                                            <p className="text-xs text-red-600 mt-1">{localErrors.address_line1}</p>
                                        )}
                                    </div>
                                    <div className="md:col-span-2">
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Address Line 2
                                        </label>
                                        <input
                                            type="text"
                                            value={profileData.address_line2}
                                            onChange={(e) => handleProfileChange("address_line2", e.target.value)}
                                            disabled={isReadOnly}
                                            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                            placeholder="Suite, floor, etc. (optional)"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            City <span className="text-red-600">*</span>
                                        </label>
                                        <div className="relative" ref={cityDropdownRef}>
                                            <input
                                                type="text"
                                                value={profileData.city}
                                                onChange={(e) => handleCityInputChange(e.target.value)}
                                                onFocus={() => setShowCityDropdown(true)}
                                                disabled={isReadOnly}
                                                className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.city ? "border-red-400" : "border-gray-300"
                                                    }`}
                                                placeholder="Type city"
                                            />
                                            {showCityDropdown && !isReadOnly && citySearchResults.length > 0 && (
                                                <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto bg-white border border-[#D5DCE6] rounded-lg shadow-lg">
                                                    {citySearchResults.map((item, index) => (
                                                        <button
                                                            key={`${item.city}-${item.country}-${index}`}
                                                            type="button"
                                                            onClick={() => handleCitySelect(item)}
                                                            className="w-full px-3 py-2 border-b border-[#E3E8EF] last:border-b-0 text-left hover:bg-gray-50 transition-colors"
                                                        >
                                                            <div className="flex items-center gap-2">
                                                                <MapPin className="w-4 h-4 text-gray-600 flex-shrink-0" />
                                                                <span className="text-sm font-medium text-gray-800">{item.city}</span>
                                                                <span className="text-sm text-gray-600">{item.country}</span>
                                                            </div>
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                        {localErrors.city && (
                                            <p className="text-xs text-red-600 mt-1">{localErrors.city}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            State / Province
                                        </label>
                                        <select
                                            value={selectedStateCode}
                                            onChange={(e) => handleStateChange(e.target.value)}
                                            disabled={isReadOnly}
                                            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                        >
                                            <option value="">Select State / Province</option>
                                            {availableStates.map((state) => (
                                                <option key={state.isoCode} value={state.isoCode}>
                                                    {state.name}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Postal Code
                                        </label>
                                        <input
                                            type="text"
                                            value={profileData.postal_code}
                                            onChange={(e) => handleProfileChange("postal_code", e.target.value)}
                                            disabled={isReadOnly}
                                            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                            placeholder="Postal code"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Country<span className="text-red-600">*</span>
                                        </label>
                                        <div className="relative" ref={countryDropdownRef}>
                                            <input
                                                type="text"
                                                value={profileData.country}
                                                onChange={(e) => {
                                                    handleCountryChange(e.target.value);
                                                    setShowCountryDropdown(true);
                                                }}
                                                onFocus={() => setShowCountryDropdown(true)}
                                                disabled={isReadOnly}
                                                className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                placeholder="Type country"
                                            />
                                            {showCountryDropdown && !isReadOnly && filteredCountryNames.length > 0 && (
                                                <div className="absolute z-20 mt-1 w-full max-h-60 overflow-y-auto bg-white border border-[#D5DCE6] rounded-lg shadow-lg">
                                                    {filteredCountryNames.map((countryName) => (
                                                        <button
                                                            key={countryName}
                                                            type="button"
                                                            onClick={() => handleCountrySelect(countryName)}
                                                            className="w-full px-3 py-2 border-b border-[#E3E8EF] last:border-b-0 text-left text-sm text-gray-800 hover:bg-gray-50 transition-colors"
                                                        >
                                                            {countryName}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Contact Info */}
                            <div className="bg-white rounded-xl shadow-sm p-6">
                                <h2 className="text-lg font-bold text-gray-800 mb-4">Contact Information</h2>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Contact Person <span className="text-red-600">*</span>
                                        </label>
                                        <input
                                            type="text"
                                            value={profileData.contact_person}
                                            onChange={(e) => handleProfileChange("contact_person", e.target.value)}
                                            disabled={isReadOnly}
                                            className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.contact_person ? "border-red-400" : "border-gray-300"
                                                }`}
                                            placeholder="Full name"
                                        />
                                        {localErrors.contact_person && (
                                            <p className="text-xs text-red-600 mt-1">{localErrors.contact_person}</p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Phone Number <span className="text-red-600">*</span>
                                        </label>
                                        <div className="w-full">
                                            <PhoneInput
                                                country={'lk'}
                                                value={profileData.contact_phone}
                                                onChange={handlePhoneChange}
                                                countryCodeEditable={false}
                                                disabled={isReadOnly}
                                                containerClass="custom-phone-input"
                                                inputClass="form-control"
                                                buttonClass="flag-dropdown"
                                                dropdownClass="text-gray-800 bg-white"
                                                searchClass="text-gray-800"
                                                preferredCountries={['lk', 'in', 'us', 'gb', 'ca', 'au']}
                                                enableSearch={true}
                                                placeholder="Enter your phone number"
                                            />
                                        </div>
                                        {phoneValidationError && (
                                            <p className="text-xs text-red-600 mt-1">
                                                {phoneValidationError}
                                            </p>
                                        )}
                                        {localErrors.contact_phone && (
                                            <p className="text-xs text-red-600 mt-1">
                                                {localErrors.contact_phone}
                                            </p>
                                        )}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-gray-700 mb-1">
                                            Email <span className="text-red-600">*</span>
                                        </label>
                                        <input
                                            type="email"
                                            value={profileData.contact_email}
                                            onChange={(e) => handleProfileChange("contact_email", e.target.value)}
                                            disabled={isReadOnly}
                                            className={`w-full border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0955AC] focus:border-transparent ${localErrors.contact_email ? "border-red-400" : "border-gray-300"
                                                }`}
                                            placeholder="contact@company.lk"
                                        />
                                        {localErrors.contact_email && (
                                            <p className="text-xs text-red-600 mt-1">{localErrors.contact_email}</p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Step 1 Actions */}
                            <div className="flex items-center justify-end">
                                <button
                                    onClick={saveProfileAndNavigate}
                                    disabled={saving}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium text-sm disabled:opacity-50"
                                >
                                    {saving ? (
                                        <>
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                            <span>Saving...</span>
                                        </>
                                    ) : (
                                        <>
                                            Next: Services
                                            <ArrowRight className="w-4 h-4" />
                                        </>
                                    )}
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ STEP 2 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                    {currentStep === 2 && (
                        <div className="space-y-6">
                            {/* Info banner */}
                            {needsRevision ? (
                                <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-4 flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-amber-700 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-bold text-amber-800">
                                            Revision Mode — Only flagged services can be edited
                                        </p>
                                        <p className="text-xs text-amber-700 mt-0.5">
                                            Update the services marked as "Revision Needed" and go back to Review &amp; Resubmit. You cannot add new services or modify other services during revision.
                                        </p>
                                    </div>
                                </div>
                            ) : canAddNewServices ? (
                                <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-start gap-3">
                                    <Info className="w-5 h-5 text-green-700 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium text-green-800">
                                            Add New Services
                                        </p>
                                        <p className="text-xs text-green-700 mt-0.5">
                                            Your existing services are shown below (read-only). You can register for additional services —
                                            expand a category, fill in the documents, and save. Then submit only your new services for review.
                                        </p>
                                    </div>
                                </div>
                            ) : null}

                            {/* Service Categories */}
                            {serviceCategories?.map((category) => {
                                const IconComp = categoryIcons[category.slug] || Building2;
                                const colors = categoryColors[category.slug] || categoryColors.warehousing;
                                const isExpanded = expandedCategories[category.id];
                                const subCategories = category.active_sub_categories || [];
                                const registeredCount = subCategories.filter((sc) =>
                                    isSubCategoryRegistered(sc.id)
                                ).length;

                                // In revision mode, only show categories that have revision_requested services
                                const revisionSubs = needsRevision
                                    ? subCategories.filter((sc) => {
                                        const reg = getSubCatRegistration(sc.id);
                                        return reg && (reg.status === 'revision_requested' || reg.status === 'rejected');
                                    })
                                    : null;

                                if (needsRevision && (!revisionSubs || revisionSubs.length === 0)) return null;

                                return (
                                    <div
                                        key={category.id}
                                        id={`category-${category.id}`}
                                        className={`rounded-xl border transition-all ${isExpanded ? `${colors.border} ${colors.bg}` : "border-[#D5DCE6] bg-white"
                                            }`}
                                    >
                                        {/* Category Header */}
                                        <button
                                            onClick={() => toggleCategory(category.id)}
                                            className="w-full flex items-center justify-between px-5 py-4 text-left"
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`w-10 h-10 rounded-xl flex items-center justify-center ${colors.iconBg}`}
                                                >
                                                    <IconComp className={`w-5 h-5 ${colors.text}`} />
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-bold text-gray-800">
                                                        {category.name}
                                                    </h3>
                                                    <p className="text-xs text-gray-600">
                                                        {needsRevision ? (
                                                            <span className="text-amber-700 font-medium">
                                                                {revisionSubs.length} service(s) need revision
                                                            </span>
                                                        ) : (
                                                            <>
                                                                {subCategories.length} sub-categories
                                                                {registeredCount > 0 && (
                                                                    <span className="ml-2 text-green-700 font-medium">
                                                                        • {registeredCount} registered
                                                                    </span>
                                                                )}
                                                            </>
                                                        )}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {needsRevision ? (
                                                    <span className="bg-amber-100 text-amber-700 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                                                        Revision
                                                    </span>
                                                ) : registeredCount > 0 ? (
                                                    <span className="bg-green-100 text-green-700 px-2.5 py-0.5 rounded-full text-xs font-semibold">
                                                        {registeredCount}
                                                    </span>
                                                ) : null}
                                                {isExpanded ? (
                                                    <ChevronDown className="w-5 h-5 text-gray-600" />
                                                ) : (
                                                    <ChevronRight className="w-5 h-5 text-gray-600" />
                                                )}
                                            </div>
                                        </button>

                                        {/* Sub-categories */}
                                        {isExpanded && (
                                            <div className="px-5 pb-5 space-y-3">
                                                {(needsRevision ? revisionSubs : subCategories).map((subCat) => {
                                                    const isRegistered = isSubCategoryRegistered(subCat.id);
                                                    const registration = getSubCatRegistration(subCat.id);
                                                    const isSubExpanded = expandedSubCategories[subCat.id];
                                                    const requiredFields = subCat.required_fields || [];
                                                    const isGovernment = requiredFields.length === 0;
                                                    const svcStatus = registration?.status;
                                                    const isRevisionService = svcStatus === 'revision_requested';
                                                    const isRejectedService = svcStatus === 'rejected';
                                                    const isDraftService = svcStatus === 'draft';
                                                    // In "add new services" mode: existing non-draft services are locked
                                                    // BUT allow rejected and revision_requested services to be edited
                                                    const isLockedExisting = canAddNewServices && isRegistered && !isDraftService && !isRevisionService && !isRejectedService;

                                                    return (
                                                        <div
                                                            key={subCat.id}
                                                            className={`rounded-lg border transition-all ${isRevisionService
                                                                    ? "border-amber-300 bg-amber-50"
                                                                    : isRejectedService
                                                                        ? "border-red-300 bg-red-50"
                                                                        : isDraftService
                                                                            ? "border-blue-300 bg-blue-50"
                                                                            : isLockedExisting
                                                                                ? "border-[#D5DCE6] bg-[#F1F4F9] opacity-75"
                                                                                : isRegistered
                                                                                    ? "border-green-300 bg-green-50"
                                                                                    : "border-[#D5DCE6] bg-white"
                                                                }`}
                                                        >
                                                            {/* Sub-category header */}
                                                            <div
                                                                className={`flex items-center justify-between px-4 py-3 ${isLockedExisting ? 'cursor-default' : 'cursor-pointer'}`}
                                                                onClick={() => !isLockedExisting && toggleSubCategory(subCat.id)}
                                                            >
                                                                <div className="flex items-center gap-3">
                                                                    {isRevisionService ? (
                                                                        <div className="w-6 h-6 rounded-full bg-amber-500 flex items-center justify-center">
                                                                            <AlertCircle className="w-3.5 h-3.5 text-white" />
                                                                        </div>
                                                                    ) : isRejectedService ? (
                                                                        <div className="w-6 h-6 rounded-full bg-red-500 flex items-center justify-center">
                                                                            <X className="w-3.5 h-3.5 text-white" />
                                                                        </div>
                                                                    ) : isRegistered ? (
                                                                        <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center">
                                                                            <Check className="w-3.5 h-3.5 text-white" />
                                                                        </div>
                                                                    ) : (
                                                                        <div className="w-6 h-6 rounded-full border-2 border-gray-300" />
                                                                    )}
                                                                    <div>
                                                                        <p className="text-sm font-semibold text-gray-800">
                                                                            {subCat.name}
                                                                        </p>
                                                                        <p className="text-xs text-gray-600">
                                                                            {isGovernment
                                                                                ? "Government-operated — No registration required"
                                                                                : `${requiredFields.length} field(s) required`}
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-2">
                                                                    {isRevisionService ? (
                                                                        <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-semibold">
                                                                            Revision Needed
                                                                        </span>
                                                                    ) : isRejectedService ? (
                                                                        <>
                                                                            <span className="text-xs bg-red-100 text-red-700 px-2 py-0.5 rounded font-semibold">
                                                                                Rejected - Resubmit
                                                                            </span>
                                                                            <button
                                                                                onClick={(e) => {
                                                                                    e.stopPropagation();
                                                                                    // Expand parent category if not already expanded
                                                                                    if (!expandedCategories[category.id]) {
                                                                                        setExpandedCategories((prev) => ({ ...prev, [category.id]: true }));
                                                                                    }
                                                                                    // Expand sub-category
                                                                                    toggleSubCategory(subCat.id);
                                                                                }}
                                                                                className="text-xs bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded font-semibold transition-colors"
                                                                            >
                                                                                Edit & Resubmit
                                                                            </button>
                                                                        </>
                                                                    ) : isLockedExisting ? (
                                                                        <span className={`text-xs px-2 py-0.5 rounded font-medium ${svcStatus === 'approved'
                                                                                ? 'bg-green-100 text-green-700'
                                                                                : svcStatus === 'submitted'
                                                                                    ? 'bg-blue-100 text-blue-700'
                                                                                    : svcStatus === 'rejected'
                                                                                        ? 'bg-red-100 text-red-700'
                                                                                        : 'bg-gray-100 text-gray-600'
                                                                            }`}>
                                                                            {svcStatus === 'approved' ? 'Approved' : svcStatus === 'submitted' ? 'Under Review' : svcStatus === 'rejected' ? 'Rejected' : svcStatus}
                                                                        </span>
                                                                    ) : isDraftService ? (
                                                                        <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
                                                                            New — Draft
                                                                        </span>
                                                                    ) : isRegistered ? (
                                                                        <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded font-medium">
                                                                            Saved
                                                                        </span>
                                                                    ) : null}
                                                                    {!isGovernment && !isLockedExisting && (
                                                                        isSubExpanded ? (
                                                                            <ChevronDown className="w-4 h-4 text-gray-600" />
                                                                        ) : (
                                                                            <ChevronRight className="w-4 h-4 text-gray-600" />
                                                                        )
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {/* Admin notes for revision and rejected services */}
                                                            {(isRevisionService || isRejectedService) && registration?.admin_notes && (
                                                                <div className={`mx-4 mb-2 rounded-lg px-3 py-2 border ${isRejectedService
                                                                        ? 'bg-red-50 border-red-300'
                                                                        : 'bg-white border-amber-300'
                                                                    }`}>
                                                                    <p className={`text-xs font-bold ${isRejectedService ? 'text-red-800' : 'text-amber-800'}`}>
                                                                        {isRejectedService ? 'Rejection Reason:' : 'Admin Notes:'}
                                                                    </p>
                                                                    <p className="text-sm text-gray-800">{registration.admin_notes}</p>
                                                                </div>
                                                            )}

                                                            {/* Sub-category form — hidden for locked existing services */}
                                                            {isSubExpanded && !isGovernment && !isLockedExisting && (
                                                                <div className="px-4 pb-4 border-t border-[#E3E8EF] pt-4">
                                                                    <ServiceRegistrationFields
                                                                        requiredFields={requiredFields}
                                                                        existingValues={
                                                                            registration?.field_values ||
                                                                            serviceFieldValues[subCat.id] ||
                                                                            {}
                                                                        }
                                                                        onChange={(values) => {
                                                                            handleServiceFieldChange(subCat.id, values);
                                                                            // Clear errors when user makes changes
                                                                            if (serviceErrors[subCat.id]) {
                                                                                setServiceErrors((prev) => {
                                                                                    const next = { ...prev };
                                                                                    delete next[subCat.id];
                                                                                    return next;
                                                                                });
                                                                            }
                                                                        }}
                                                                        errors={serviceErrors[subCat.id] || {}}
                                                                    />

                                                                    {/* Sub-category actions */}
                                                                    {(!isReadOnly || isRevisionService || canAddNewServices) && (
                                                                        <div className="flex items-center justify-between gap-2 mt-4 pt-3 border-t border-[#E3E8EF]">
                                                                            <div>
                                                                                {/* Remove button: only for draft services or normal mode non-read-only */}
                                                                                {isDraftService && canAddNewServices ? (
                                                                                    <button
                                                                                        onClick={() => removeServiceRegistration(subCat)}
                                                                                        className="flex items-center gap-1.5 px-4 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium"
                                                                                    >
                                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                                        Remove
                                                                                    </button>
                                                                                ) : !isReadOnly && isRegistered && !isRevisionService ? (
                                                                                    <button
                                                                                        onClick={() => removeServiceRegistration(subCat)}
                                                                                        className="flex items-center gap-1.5 px-4 py-2 text-red-600 border border-red-200 rounded-lg hover:bg-red-50 transition-colors text-sm font-medium"
                                                                                    >
                                                                                        <Trash2 className="w-3.5 h-3.5" />
                                                                                        Remove
                                                                                    </button>
                                                                                ) : <div />}
                                                                            </div>
                                                                            <button
                                                                                onClick={() =>
                                                                                    handleServiceRegistrationAction(
                                                                                        subCat,
                                                                                        isRevisionService,
                                                                                        isRegistered,
                                                                                        isRejectedService
                                                                                    )
                                                                                }
                                                                                disabled={saving}
                                                                                className={`flex items-center gap-1.5 px-5 py-2 text-white rounded-lg transition-colors text-sm font-medium disabled:opacity-50 ${isRevisionService || isRejectedService
                                                                                        ? 'bg-red-600 hover:bg-red-700'
                                                                                        : 'bg-[#0955AC] hover:bg-[#074a94]'
                                                                                    }`}
                                                                            >
                                                                                {saving ? (
                                                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                                ) : (
                                                                                    <Save className="w-3.5 h-3.5" />
                                                                                )}
                                                                                {isRejectedService ? "Resubmit" : isRevisionService ? "Update & Fix" : isRegistered ? "Update" : "Save"}
                                                                            </button>
                                                                        </div>
                                                                    )}
                                                                </div>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                );
                            })}

                            {/* Step 2 Actions */}
                            <div className="flex items-center justify-between">
                                <button
                                    onClick={() => navigateToStep(isApprovedVendor ? 3 : 1)}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium text-sm"
                                >
                                    <ArrowLeft className="w-4 h-4" />
                                    {isApprovedVendor ? "Back: Review" : "Back: Profile"}
                                </button>
                                <button
                                    onClick={() => {
                                        if (registeredServiceCount === 0) {
                                            setErrorMessage("Please register for at least one service before proceeding.");
                                            setTimeout(() => setErrorMessage(""), 4000);
                                        } else {
                                            navigateToStep(3);
                                        }
                                    }}
                                    className="flex items-center gap-2 px-6 py-2.5 bg-gray-800 text-white rounded-lg hover:bg-gray-700 transition-colors font-medium text-sm"
                                >
                                    Next: Review
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    )}

                    {/* ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ STEP 3 ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ */}
                    {currentStep === 3 && (
                        <div className="space-y-6">
                            {/* Revision Requested Banner */}
                            {needsRevision && (
                                <div className="bg-amber-50 border-2 border-amber-400 rounded-xl p-5 shadow-sm">
                                    <div className="flex items-start gap-3">
                                        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-amber-200 flex items-center justify-center">
                                            <AlertCircle className="w-6 h-6 text-amber-700" />
                                        </div>
                                        <div className="flex-1">
                                            <p className="text-base font-bold text-amber-900 mb-1">Action Required — Revision Requested</p>
                                            <p className="text-sm text-amber-800">
                                                The admin has reviewed your submission and requested changes. Please review the notes below, update the flagged services using the <strong>Edit</strong> buttons, and click <strong>Resubmit for Review</strong>.
                                            </p>
                                        </div>
                                    </div>
                                    {vendorProfile?.admin_notes && (
                                        <div className="mt-3 bg-white border border-amber-300 rounded-lg px-4 py-3">
                                            <p className="text-xs font-bold text-amber-800 uppercase tracking-wider mb-1">Admin Notes</p>
                                            <p className="text-sm text-gray-800 leading-relaxed">{vendorProfile.admin_notes}</p>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Submitted / Under Review notice */}
                            {isReadOnly && !canAddNewServices && (
                                <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-start gap-3">
                                    <Info className="w-5 h-5 text-blue-600 mt-0.5 flex-shrink-0" />
                                    <div>
                                        <p className="text-sm font-medium text-blue-800">
                                            {vendorProfile?.submission_status === "submitted"
                                                ? "Your profile is under review. You cannot make changes while it's being reviewed."
                                                : "Your profile has been approved."}
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Add New Services prompt for submitted/approved vendors */}
                            {canAddNewServices && (
                                <div className="bg-green-50 border border-green-200 rounded-xl p-4 flex items-start gap-3">
                                    <Info className="w-5 h-5 text-green-700 mt-0.5 flex-shrink-0" />
                                    <div className="flex-1">
                                        <p className="text-sm font-medium text-green-800">
                                            {vendorProfile?.submission_status === "approved"
                                                ? "Your profile is approved! You can add new services anytime."
                                                : "Your profile is under review. You can still add new services independently."}
                                        </p>
                                        <p className="text-xs text-green-700 mt-0.5">
                                            New services will be submitted separately for admin review without affecting your existing services.
                                        </p>
                                    </div>
                                    <button
                                        onClick={() => navigateToStep(2)}
                                        className="flex-shrink-0 flex items-center gap-1.5 px-4 py-2 bg-green-700 text-white rounded-lg hover:bg-green-700 transition-colors text-sm font-medium"
                                    >
                                        <FileText className="w-3.5 h-3.5" />
                                        Add New Service
                                    </button>
                                </div>
                            )}

                            {/* New Services Pending Submission */}
                            {canAddNewServices && hasDraftServices && (
                                <div className="bg-blue-50 border-2 border-blue-300 rounded-xl p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-start gap-3">
                                            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-blue-200 flex items-center justify-center">
                                                <FileText className="w-4 h-4 text-blue-700" />
                                            </div>
                                            <div>
                                                <p className="text-sm font-bold text-blue-900">{draftServiceCount} New Service{draftServiceCount > 1 ? 's' : ''} Ready to Submit</p>
                                                <p className="text-xs text-blue-700 mt-0.5">
                                                    You have {draftServiceCount} new service{draftServiceCount > 1 ? 's' : ''} saved as draft. Submit them for admin review.
                                                </p>
                                            </div>
                                        </div>
                                        <button
                                            onClick={submitNewServices}
                                            disabled={submitting}
                                            className="flex items-center gap-2 px-6 py-2.5 bg-[#0955AC] text-white rounded-lg hover:bg-[#074a94] transition-colors font-semibold text-sm disabled:opacity-50 shadow-lg shadow-blue-200"
                                        >
                                            {submitting ? (
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                            ) : (
                                                <Send className="w-4 h-4" />
                                            )}
                                            Submit New Services
                                        </button>
                                    </div>
                                </div>
                            )}

                            {/* Profile Summary */}
                            <div className="bg-white rounded-xl shadow-sm p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                        <Eye className="w-5 h-5 text-[#0955AC]" />
                                        {isBusiness ? "Business Profile Summary" : "Personal Profile Summary"}
                                    </h2>
                                    {!isEditingProfileSummary && (!needsRevision || isReadOnly) && (
                                        <button
                                            onClick={() => {
                                                logButtonActivity("edit_profile_summary", {
                                                    targetType: "vendor_profile",
                                                    targetId: vendorProfile?.id || null,
                                                });
                                                setIsEditingProfileSummary(true);
                                            }}
                                            className="h-9 w-9 rounded-lg border border-blue-200 text-[#0955AC] hover:bg-blue-50 flex items-center justify-center"
                                            aria-label="Edit profile summary"
                                            title="Edit"
                                        >
                                            <Pencil className="w-4 h-4" />
                                        </button>
                                    )}
                                    {isEditingProfileSummary && (
                                        <div className="flex gap-2">
                                            <button
                                                onClick={() => {
                                                    logButtonActivity("cancel_profile_summary_edit", {
                                                        targetType: "vendor_profile",
                                                        targetId: vendorProfile?.id || null,
                                                    });

                                                    setIsEditingProfileSummary(false);
                                                    // Reset to original values
                                                    setProfileData({
                                                        company_name: vendorProfile?.company_name || "",
                                                        business_registration_no: vendorProfile?.business_registration_no || "",
                                                        tax_id: vendorProfile?.tax_id || "",
                                                        business_type: vendorProfile?.business_type || (isBusiness ? "company" : "individual"),
                                                        description: vendorProfile?.description || "",
                                                        website: vendorProfile?.website || "",
                                                        established_year: vendorProfile?.established_year || "",
                                                        employee_count: vendorProfile?.employee_count || "",
                                                        address_line1: vendorProfile?.address_line1 || "",
                                                        address_line2: vendorProfile?.address_line2 || "",
                                                        city: vendorProfile?.city || "",
                                                        state: vendorProfile?.state || "",
                                                        postal_code: vendorProfile?.postal_code || "",
                                                        country: vendorProfile?.country || "Sri Lanka",
                                                        contact_phone: vendorProfile?.contact_phone || "",
                                                        contact_email: vendorProfile?.contact_email || user?.email || "",
                                                        contact_person: vendorProfile?.contact_person || user?.name || "",
                                                    });
                                                }}
                                                className="flex items-center gap-1 px-3 py-1.5 text-sm text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-50"
                                            >
                                                <X className="w-4 h-4" />
                                                
                                            </button>
                                            <button
                                                onClick={saveProfileOnly}
                                                disabled={saving}
                                                className="flex items-center gap-1 px-4 py-1.5 text-sm bg-blue-700 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                                            >
                                                {saving ? (
                                                    <Loader2 className="w-4 h-4 animate-spin" />
                                                ) : (
                                                    <Save className="w-4 h-4" />
                                                )}
                                                
                                            </button>
                                        </div>
                                    )}
                                </div>

                                {vendorProfile ? (
                                    isEditingProfileSummary ? (
                                        <div className="space-y-4">
                                            {/* Company/Full Name */}
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    {isBusiness ? "Company Name" : "Full Name"} <span className="text-red-600">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    value={profileData.company_name}
                                                    onChange={(e) => handleProfileChange("company_name", e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                />
                                                {localErrors.company_name && (
                                                    <p className="text-red-600 text-xs mt-1">{localErrors.company_name}</p>
                                                )}
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* NIC/Registration No */}
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        {isBusiness ? "Registration No." : "NIC Number"} <span className="text-red-600">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={profileData.business_registration_no}
                                                        onChange={(e) => isBusiness 
                                                            ? handleProfileChange("business_registration_no", e.target.value)
                                                            : handleNICChange(e.target.value)
                                                        }
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                    />
                                                    {localErrors.business_registration_no && (
                                                        <p className="text-red-600 text-xs mt-1">{localErrors.business_registration_no}</p>
                                                    )}
                                                </div>

                                                {/* Contact Person */}
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Contact Person <span className="text-red-600">*</span>
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={profileData.contact_person}
                                                        onChange={(e) => handleProfileChange("contact_person", e.target.value)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                    />
                                                </div>
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                {/* Phone */}
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Phone <span className="text-red-600">*</span>
                                                    </label>
                                                    <PhoneInput
                                                        country={'lk'}
                                                        value={profileData.contact_phone}
                                                        onChange={handlePhoneChange}
                                                        inputClass="!w-full !px-4 !py-2 !border !border-gray-300 !rounded-lg"
                                                        containerClass="w-full"
                                                    />
                                                    {phoneValidationError && (
                                                        <p className="text-red-600 text-xs mt-1">{phoneValidationError}</p>
                                                    )}
                                                </div>

                                                {/* Email */}
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">
                                                        Email <span className="text-red-600">*</span>
                                                    </label>
                                                    <input
                                                        type="email"
                                                        value={profileData.contact_email}
                                                        onChange={(e) => handleProfileChange("contact_email", e.target.value)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                    />
                                                </div>
                                            </div>

                                            {/* Address */}
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                                    Address Line 1 <span className="text-red-600">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    value={profileData.address_line1}
                                                    onChange={(e) => handleProfileChange("address_line1", e.target.value)}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                />
                                            </div>

                                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">City <span className="text-red-600">*</span></label>
                                                    <input
                                                        type="text"
                                                        value={profileData.city}
                                                        onChange={(e) => handleProfileChange("city", e.target.value)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">State</label>
                                                    <input
                                                        type="text"
                                                        value={profileData.state}
                                                        onChange={(e) => handleProfileChange("state", e.target.value)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-sm font-medium text-gray-700 mb-1">Postal Code</label>
                                                    <input
                                                        type="text"
                                                        value={profileData.postal_code}
                                                        onChange={(e) => handleProfileChange("postal_code", e.target.value)}
                                                        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                    />
                                                </div>
                                            </div>

                                            {isBusiness && (
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
                                                        <input
                                                            type="url"
                                                            value={profileData.website}
                                                            onChange={(e) => handleProfileChange("website", e.target.value)}
                                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-sm font-medium text-gray-700 mb-1">Tax ID</label>
                                                        <input
                                                            type="text"
                                                            value={profileData.tax_id}
                                                            onChange={(e) => handleProfileChange("tax_id", e.target.value)}
                                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                        />
                                                    </div>
                                                </div>
                                            )}

                                            {/* Description */}
                                            <div>
                                                <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                                <textarea
                                                    value={profileData.description}
                                                    onChange={(e) => handleProfileChange("description", e.target.value)}
                                                    rows={3}
                                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#0955AC] focus:border-transparent"
                                                />
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                            {logoPreview && (
                                                <div className="md:col-span-2 mb-2">
                                                    <img
                                                        src={logoPreview}
                                                        alt="Company Logo"
                                                        className="w-16 h-16 rounded-lg object-cover border border-[#D5DCE6]"
                                                    />
                                                </div>
                                            )}
                                            <SummaryItem label={isBusiness ? "Company Name" : "Full Name"} value={vendorProfile.company_name} />
                                            <SummaryItem label={isBusiness ? "Registration No." : "NIC Number"} value={vendorProfile.business_registration_no} />
                                            {isBusiness && <SummaryItem label="Tax ID" value={vendorProfile.tax_id} />}
                                            {isBusiness && <SummaryItem label="Business Type" value={vendorProfile.business_type} />}
                                            {isBusiness && <SummaryItem label="Established" value={vendorProfile.established_year} />}
                                            {isBusiness && <SummaryItem label="Employees" value={vendorProfile.employee_count} />}
                                            <SummaryItem
                                                label="Address"
                                                value={[
                                                    vendorProfile.address_line1,
                                                    vendorProfile.address_line2,
                                                    vendorProfile.city,
                                                    vendorProfile.state,
                                                    vendorProfile.postal_code,
                                                    vendorProfile.country,
                                                ]
                                                    .filter(Boolean)
                                                    .join(", ")}
                                            />
                                            <SummaryItem label="Contact Person" value={vendorProfile.contact_person} />
                                            <SummaryItem label="Phone" value={vendorProfile.contact_phone} />
                                            <SummaryItem label="Email" value={vendorProfile.contact_email} />
                                            {vendorProfile.website && (
                                                <SummaryItem label="Website" value={vendorProfile.website} />
                                            )}
                                            {vendorProfile.description && (
                                                <div className="md:col-span-2">
                                                    <SummaryItem label="Description" value={vendorProfile.description} />
                                                </div>
                                            )}
                                        </div>
                                    )
                                ) : (
                                    <div className="text-center py-8 text-gray-600">
                                        <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                                        <p className="text-sm">No profile data yet. Please complete Step 1.</p>
                                    </div>
                                )}
                            </div>

                            {/* Registered Services Summary */}
                            <div className="bg-white rounded-xl shadow-sm p-6">
                                <div className="flex items-center justify-between mb-4">
                                    <h2 className="text-lg font-bold text-gray-800 flex items-center gap-2">
                                        <FileText className="w-5 h-5 text-[#0955AC]" />
                                        Registered Services ({registeredServiceCount})
                                    </h2>
                                    {(!isReadOnly || needsRevision || canAddNewServices) && (
                                        <button
                                            onClick={() => navigateToStep(2)}
                                            className={`text-sm font-medium px-3 py-1 rounded-lg transition-colors ${needsRevision
                                                    ? 'bg-amber-100 text-amber-700 hover:bg-amber-200'
                                                    : canAddNewServices
                                                        ? 'bg-green-100 text-green-700 hover:bg-green-200'
                                                        : 'text-[#0955AC] hover:underline'
                                                }`}
                                        >
                                            {canAddNewServices ? 'Add New Service' : 'Edit Services'}
                                        </button>
                                    )}
                                </div>

                                {registeredServiceCount > 0 ? (
                                    <div className="space-y-3">
                                        {serviceCategories?.map((category) => {
                                            const subCategories = category.active_sub_categories || [];
                                            const registeredSubs = subCategories.filter((sc) =>
                                                isSubCategoryRegistered(sc.id)
                                            );

                                            if (registeredSubs.length === 0) return null;

                                            const IconComp = categoryIcons[category.slug] || Building2;
                                            const colors = categoryColors[category.slug] || categoryColors.warehousing;

                                            return (
                                                <div
                                                    key={category.id}
                                                    className={`rounded-lg border p-4 ${colors.border} ${colors.bg}`}
                                                >
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <IconComp className={`w-4 h-4 ${colors.text}`} />
                                                        <h3 className={`text-sm font-bold ${colors.text}`}>
                                                            {category.name}
                                                        </h3>
                                                    </div>
                                                    <div className="space-y-1.5">
                                                        {registeredSubs.map((sub) => {
                                                            const reg = getSubCatRegistration(sub.id);
                                                            const fieldCount = Object.keys(reg?.field_values || {}).length;
                                                            const svcStatus = reg?.status;
                                                            const svcStatusConfig = {
                                                                approved: { bg: 'bg-green-100', text: 'text-green-700', label: 'Approved' },
                                                                submitted: { bg: 'bg-blue-100', text: 'text-blue-700', label: 'Pending' },
                                                                revision_requested: { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Revision Needed' },
                                                                rejected: { bg: 'bg-red-100', text: 'text-red-700', label: 'Rejected' },
                                                                draft: { bg: 'bg-gray-100', text: 'text-gray-600', label: 'Draft' },
                                                            };
                                                            const statusStyle = svcStatusConfig[svcStatus] || svcStatusConfig.draft;
                                                            return (
                                                                <div key={sub.id} className="bg-white rounded-md px-3 py-2">
                                                                    <div className="flex items-center gap-2 text-sm text-gray-700">
                                                                        <Check className="w-4 h-4 text-green-700" />
                                                                        <span className="font-medium">{sub.name}</span>
                                                                        <span className={`ml-auto px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusStyle.bg} ${statusStyle.text}`}>
                                                                            {statusStyle.label}
                                                                        </span>
                                                                    </div>
                                                                    {reg?.admin_notes && (svcStatus === 'revision_requested' || svcStatus === 'rejected') && (
                                                                        <div className={`mt-1.5 ml-6 text-xs px-2.5 py-1.5 rounded ${svcStatus === 'rejected' ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-amber-50 text-amber-700 border border-amber-200'
                                                                            }`}>
                                                                            <span className="font-semibold">Admin: </span>{reg.admin_notes}
                                                                        </div>
                                                                    )}
                                                                    <span className="text-xs text-gray-600 ml-6">
                                                                        {fieldCount} field(s) completed
                                                                    </span>
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="text-center py-8 text-gray-600">
                                        <AlertCircle className="w-8 h-8 mx-auto mb-2" />
                                        <p className="text-sm">No services registered yet. Please complete Step 2.</p>
                                    </div>
                                )}
                            </div>

                            {/* Step 3 Actions */}
                            <div className="flex items-center justify-between">
                                {(!isReadOnly || needsRevision) ? (
                                    <button
                                        onClick={() => navigateToStep(2)}
                                        className="flex items-center gap-2 px-6 py-2.5 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300 transition-colors font-medium text-sm"
                                    >
                                        <ArrowLeft className="w-4 h-4" />
                                        Back: Services
                                    </button>
                                ) : <div />}

                                {(!isReadOnly || needsRevision) && (
                                    <button
                                        onClick={submitForReview}
                                        disabled={submitting || !vendorProfile || registeredServiceCount === 0}
                                        className={`flex items-center gap-2 px-8 py-3 text-white rounded-lg transition-colors font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed shadow-lg ${needsRevision
                                                ? 'bg-amber-600 hover:bg-amber-700 shadow-amber-200'
                                                : 'bg-green-600 hover:bg-green-700 shadow-green-200'
                                            }`}
                                    >
                                        {submitting ? (
                                            <Loader2 className="w-4 h-4 animate-spin" />
                                        ) : (
                                            <Send className="w-4 h-4" />
                                        )}
                                        {needsRevision ? 'Resubmit for Review' : 'Submit for Review'}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}
                </div>

                <AnimatePresence>
                    {actionModalState.isOpen && actionModalConfig && (
                        <ActionModalTemplate
                            title={actionModalConfig.title}
                            description={actionModalConfig.description}
                            processing={
                                actionModalState.action === "submit_profile"
                                    ? submitting
                                    : actionModalState.action === "update_service"
                                        ? saving
                                        : false
                            }
                            processingText={actionModalConfig.processingText}
                            confirmText={actionModalConfig.confirmText}
                            confirmClassName={actionModalConfig.confirmClassName}
                            onClose={closeActionModal}
                            onConfirm={handleActionConfirm}
                            theme="light"
                        />
                    )}
                </AnimatePresence>

                {/* Animations */}
                <style>{`
                @keyframes fade-in {
                    from { opacity: 0; transform: translateY(-10px); }
                    to { opacity: 1; transform: translateY(0); }
                }
                .animate-fade-in {
                    animation: fade-in 0.3s ease-out;
                }
            `}</style>
            </div>
        </VendorShellLayout>
    );
};

// Summary item helper component
const SummaryItem = ({ label, value }) => {
    if (!value) return null;
    return (
        <div>
            <p className="text-xs text-gray-600 mb-0.5">{label}</p>
            <p className="text-sm font-medium text-gray-800">{value}</p>
        </div>
    );
};

export default VendorProfile;
